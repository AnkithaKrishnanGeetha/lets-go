import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { isLocalDatabase } from "./localDatabase";
import {
  compareLedger,
  readCommittedMigrations,
  readLedger,
} from "./migrationLedger";

// Database test: runs against the LOCAL database only (skipped otherwise, like schema.db.test.ts).
// In CI it runs after "Apply database migrations", so the ledger check used by the migration
// workflow (.github/workflows/migrate.yml) is exercised on every pull request.
const url = process.env.DATABASE_URL ?? "";

describe.skipIf(!isLocalDatabase(url))(
  "migration ledger (local database)",
  () => {
    let sql: postgres.Sql;

    beforeAll(() => {
      sql = postgres(url);
    });

    afterAll(async () => {
      await sql.end();
    });

    it("the ledger of the migrated local database matches the committed drizzle folder", async () => {
      const committed = readCommittedMigrations();
      const ledger = await readLedger(sql);
      expect(compareLedger(committed, ledger)).toEqual({
        ok: true,
        rows: committed.length,
        pending: 0,
      });
    });
  },
);
