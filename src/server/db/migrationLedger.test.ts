import { describe, expect, it } from "vitest";
import {
  compareLedger,
  isLedgerMissing,
  projectRef,
  readCommittedMigrations,
  type CommittedMigration,
} from "./migrationLedger";

// Three made-up migrations, in the order the journal lists them.
const COMMITTED: CommittedMigration[] = [
  { hash: "a".repeat(64), folderMillis: 1000 },
  { hash: "b".repeat(64), folderMillis: 2000 },
  { hash: "c".repeat(64), folderMillis: 3000 },
];

// The ledger rows as postgres.js returns them: created_at is a bigint, so it arrives as text.
const LEDGER = COMMITTED.map((m) => ({
  hash: m.hash,
  created_at: String(m.folderMillis),
}));

describe("compareLedger", () => {
  it("is ok when every committed migration is in the ledger, in order", () => {
    expect(compareLedger(COMMITTED, LEDGER)).toEqual({
      ok: true,
      rows: 3,
      pending: 0,
    });
  });

  it("accepts created_at as a number too", () => {
    const numbers = COMMITTED.map((m) => ({
      hash: m.hash,
      created_at: m.folderMillis,
    }));
    expect(compareLedger(COMMITTED, numbers)).toEqual({
      ok: true,
      rows: 3,
      pending: 0,
    });
  });

  it("reports a migration that was not applied as missing, with its row number", () => {
    expect(compareLedger(COMMITTED, LEDGER.slice(0, 2))).toEqual({
      ok: false,
      row: 3,
      reason: "missing",
    });
  });

  it("reports a ledger row that has no committed migration as extra", () => {
    const extra = [...LEDGER, { hash: "d".repeat(64), created_at: "4000" }];
    expect(compareLedger(COMMITTED, extra)).toEqual({
      ok: false,
      row: 4,
      reason: "extra",
    });
  });

  it("reports a different hash (the file was edited after it was applied)", () => {
    const edited = LEDGER.map((r, i) =>
      i === 1 ? { ...r, hash: "e".repeat(64) } : r,
    );
    expect(compareLedger(COMMITTED, edited)).toEqual({
      ok: false,
      row: 2,
      reason: "hash",
    });
  });

  it("reports a different created_at (a migration in the wrong order, which Drizzle would skip silently)", () => {
    const moved = LEDGER.map((r, i) =>
      i === 1 ? { ...r, created_at: "2500" } : r,
    );
    expect(compareLedger(COMMITTED, moved)).toEqual({
      ok: false,
      row: 2,
      reason: "created_at",
    });
  });

  it("reports only the first difference", () => {
    const broken = [
      LEDGER[0],
      { hash: "x".repeat(64), created_at: "9" },
      { hash: "y".repeat(64), created_at: "9" },
    ];
    expect(compareLedger(COMMITTED, broken)).toEqual({
      ok: false,
      row: 2,
      reason: "hash",
    });
  });

  it("is ok for an empty repo and an empty ledger", () => {
    expect(compareLedger([], [])).toEqual({ ok: true, rows: 0, pending: 0 });
  });
});

describe("compareLedger before migrating", () => {
  it("is ok when the ledger is the start of the committed list, and counts the pending migrations", () => {
    expect(compareLedger(COMMITTED, LEDGER.slice(0, 2), "before")).toEqual({
      ok: true,
      rows: 2,
      pending: 1,
    });
  });

  it("is ok with nothing pending when the ledger already holds everything", () => {
    expect(compareLedger(COMMITTED, LEDGER, "before")).toEqual({
      ok: true,
      rows: 3,
      pending: 0,
    });
  });

  it("is ok for an empty ledger table (every migration pending)", () => {
    expect(compareLedger(COMMITTED, [], "before")).toEqual({
      ok: true,
      rows: 0,
      pending: 3,
    });
  });

  it("stops on an earlier row that differs, even though newer migrations are pending (drift)", () => {
    const drifted = [LEDGER[0], { ...LEDGER[1], hash: "e".repeat(64) }];
    expect(compareLedger(COMMITTED, drifted, "before")).toEqual({
      ok: false,
      row: 2,
      reason: "hash",
    });
  });

  it("stops on a row with a different time (a migration applied out of order)", () => {
    const moved = [{ ...LEDGER[0], created_at: "999" }];
    expect(compareLedger(COMMITTED, moved, "before")).toEqual({
      ok: false,
      row: 1,
      reason: "created_at",
    });
  });

  it("stops on a ledger row that has no committed migration", () => {
    const extra = [...LEDGER, { hash: "d".repeat(64), created_at: "4000" }];
    expect(compareLedger(COMMITTED, extra, "before")).toEqual({
      ok: false,
      row: 4,
      reason: "extra",
    });
  });
});

describe("isLedgerMissing", () => {
  it("is true when the ledger table or the drizzle schema does not exist (a brand-new database)", () => {
    expect(isLedgerMissing("42P01")).toBe(true);
    expect(isLedgerMissing("3F000")).toBe(true);
  });

  it("is false for any other failure, so it is never mistaken for an empty ledger", () => {
    for (const code of [
      "ECONNREFUSED",
      "28P01",
      "3D000",
      "42501",
      "",
      undefined,
      42,
    ]) {
      expect(isLedgerMissing(code)).toBe(false);
    }
  });
});

describe("readCommittedMigrations", () => {
  it("reads every migration in the committed drizzle folder, with Drizzle's own hash and time", () => {
    const migrations = readCommittedMigrations();
    expect(migrations.length).toBeGreaterThanOrEqual(11);
    for (const m of migrations) {
      expect(m.hash).toMatch(/^[0-9a-f]{64}$/);
      expect(Number.isInteger(m.folderMillis)).toBe(true);
    }
    // The journal lists them oldest first; Drizzle relies on that order.
    const times = migrations.map((m) => m.folderMillis);
    expect([...times].sort((a, b) => a - b)).toEqual(times);
  });
});

describe("projectRef", () => {
  it("returns the Supabase project ref from a pooler URL", () => {
    expect(
      projectRef(
        "postgresql://postgres.abcdefghijklmnop:secret@aws-0-eu-central-1.pooler.supabase.com:5432/postgres?sslmode=verify-full",
      ),
    ).toBe("abcdefghijklmnop");
  });

  it("returns local for the local database", () => {
    expect(
      projectRef("postgresql://postgres:postgres@127.0.0.1:54322/postgres"),
    ).toBe("local");
  });

  it("returns unknown for any other URL, never the URL or its parts", () => {
    expect(projectRef("postgresql://someone:secret@db.example.com/x")).toBe(
      "unknown",
    );
    expect(projectRef("not a url with secret")).toBe("unknown");
    expect(projectRef("postgresql://postgres.bad%20ref!:p@h/db")).toBe(
      "unknown",
    );
  });
});
