import "server-only";
import { readMigrationFiles } from "drizzle-orm/migrator";
import type postgres from "postgres";
import { isLocalDatabase } from "./localDatabase";

/**
 * The migration ledger check (task 12f).
 *
 * Every database keeps a ledger of the migrations applied to it: the table
 * drizzle.__drizzle_migrations, one row per migration with the sha256 hash of its
 * SQL file and the journal time ("when") as created_at. After a migration run, the
 * ledger must match the committed drizzle/ folder exactly: same number of rows,
 * same hashes, same times, same order. A difference means a migration was not
 * applied, was edited after it was applied, or was skipped (Drizzle silently skips
 * a migration whose time is older than the last one applied).
 */

export type CommittedMigration = { hash: string; folderMillis: number };

// created_at is a bigint column; postgres.js returns it as text.
export type LedgerRow = { hash: string; created_at: string | number };

// exact: after migrating, the ledger must hold every committed migration, nothing more.
// before: before migrating, the ledger must be the start of the committed list (the rest is
// pending). Drizzle itself only looks at the newest row, so without this check it would apply new
// migrations on top of a database whose earlier rows differ from the repo.
export type LedgerMode = "exact" | "before";

export type LedgerResult =
  | { ok: true; rows: number; pending: number }
  | {
      ok: false;
      // 1-based, like the migration numbers people read (row 1 = 0000_...).
      row: number;
      reason: "missing" | "extra" | "hash" | "created_at";
    };

/**
 * Reads the committed migrations with Drizzle's own reader, so the hash is
 * computed exactly the way `drizzle-kit migrate` computes it.
 */
export function readCommittedMigrations(
  migrationsFolder = "drizzle",
): CommittedMigration[] {
  return readMigrationFiles({ migrationsFolder }).map((m) => ({
    hash: m.hash,
    folderMillis: m.folderMillis,
  }));
}

/**
 * Compares the two lists row by row and reports the first difference only.
 * In "before" mode, committed migrations not yet in the ledger are pending, not missing.
 */
export function compareLedger(
  committed: CommittedMigration[],
  ledger: LedgerRow[],
  mode: LedgerMode = "exact",
): LedgerResult {
  const length = Math.max(committed.length, ledger.length);
  for (let i = 0; i < length; i++) {
    const expected = committed[i];
    const actual = ledger[i];
    if (!actual) {
      if (mode === "before") break;
      return { ok: false, row: i + 1, reason: "missing" };
    }
    if (!expected) return { ok: false, row: i + 1, reason: "extra" };
    if (actual.hash !== expected.hash) {
      return { ok: false, row: i + 1, reason: "hash" };
    }
    if (Number(actual.created_at) !== expected.folderMillis) {
      return { ok: false, row: i + 1, reason: "created_at" };
    }
  }
  return {
    ok: true,
    rows: ledger.length,
    pending: committed.length - ledger.length,
  };
}

/**
 * True when the database has no ledger yet: the table (42P01) or the drizzle schema (3F000)
 * does not exist. That is a brand-new database where every migration is pending; Drizzle
 * creates the ledger on its first run.
 */
export function isLedgerMissing(code: unknown): boolean {
  return code === "42P01" || code === "3F000";
}

/** The ledger rows, oldest first (the order Drizzle applies them). No trip data. */
export async function readLedger(sql: postgres.Sql): Promise<LedgerRow[]> {
  return sql<LedgerRow[]>`
    select hash, created_at from drizzle.__drizzle_migrations order by created_at, id
  `;
}

// A Supabase project ref: 20 lowercase letters (checked loosely: letters and digits).
const PROJECT_REF = /^[a-z0-9]{1,40}$/;

/**
 * Which database a log line is about, without printing the URL: the Supabase
 * project ref from the pooler user name (`postgres.<ref>`), "local" for this
 * machine, otherwise "unknown". The ref is not a secret (it is in the project URL).
 */
export function projectRef(databaseUrl: string): string {
  if (isLocalDatabase(databaseUrl)) return "local";
  try {
    const user = new URL(databaseUrl).username;
    const ref = user.startsWith("postgres.") ? user.slice(9) : "";
    return PROJECT_REF.test(ref) ? ref : "unknown";
  } catch {
    return "unknown";
  }
}
