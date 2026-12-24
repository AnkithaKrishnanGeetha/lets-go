import "server-only";
import postgres from "postgres";
import { expect, it } from "vitest";
import { connectionOptions } from "./connectionOptions";
import {
  compareLedger,
  isLedgerMissing,
  projectRef,
  readCommittedMigrations,
  readLedger,
  type LedgerRow,
} from "./migrationLedger";

// Ledger check (npm run db:check-ledger), run by the migration workflow after each migrate
// (.github/workflows/migrate.yml) and by hand against the local database. Reads DATABASE_URL,
// DATABASE_CA_CERT and EXPECTED_PROJECT_REF from the environment (never from .env.local) and
// connects with the app's own TLS rules (connectionOptions: verify-full with Supabase's CA for
// any database that is not local).
// LEDGER_CHECK=before (set by the workflow before each migrate): the ledger must be the start of
// the committed list, so a drifted database is stopped before anything new is applied. Otherwise
// the exact check: the ledger holds every committed migration, nothing more.
// Prints only the project ref, the row counts or the first mismatch: never the URL, host or rows.
// A mismatch or a connection failure fails the run (exit code 1).
it("the database's migration ledger matches the committed drizzle folder", async () => {
  const url = process.env.DATABASE_URL ?? "";
  if (url === "") throw new Error("DATABASE_URL is not set");
  const ref = projectRef(url);
  const mode = process.env.LEDGER_CHECK === "before" ? "before" : "exact";
  // Set by the migration workflow (a plain variable of each GitHub environment): catches swapped
  // or copied DATABASE_URL secrets. Not set for a hand check against the local database.
  const expected = process.env.EXPECTED_PROJECT_REF ?? "";
  if (expected !== "" && ref !== expected) {
    throw new Error(`DATABASE_URL is for ${ref}, expected ${expected}`);
  }

  const sql = postgres(url, {
    ...connectionOptions(url, process.env.DATABASE_CA_CERT),
    max: 1,
  });
  let ledger: LedgerRow[];
  try {
    ledger = await readLedger(sql);
  } catch (error) {
    // Keep only a fixed code (e.g. ECONNREFUSED, 28P01, SELF_SIGNED_CERT_IN_CHAIN), never the message.
    const code = (error as { code?: unknown }).code;
    // Before migrating, a brand-new database without a ledger is empty: everything is pending.
    // After migrating, a missing ledger is always a failure.
    if (mode === "before" && isLedgerMissing(code)) {
      ledger = [];
    } else {
      throw new Error(
        `cannot read the migration ledger on ${ref} (${typeof code === "string" ? code : "no code"})`,
      );
    }
  } finally {
    await sql.end();
  }

  const result = compareLedger(readCommittedMigrations(), ledger, mode);
  const when = mode === "before" ? " before migrating" : "";
  if (result.ok) {
    console.log(
      `ledger ok${when} on ${ref}: ${result.rows} rows` +
        (mode === "before" ? `, ${result.pending} pending` : ""),
    );
  } else {
    console.log(
      `ledger mismatch${when} on ${ref} at row ${result.row} (${result.reason})`,
    );
  }
  expect(result.ok).toBe(true);
});
