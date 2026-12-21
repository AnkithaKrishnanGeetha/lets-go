import { describe, expect, it } from "vitest";
import { isLocalDatabase } from "./localDatabase";

// The database tests skip themselves when DATABASE_URL is missing or not local, so a wrong URL in CI
// would turn 32 tests into silent skips and the run would stay green. CI sets REQUIRE_DB=1, which
// makes that case fail here instead. Locally (no REQUIRE_DB) this test is skipped.
describe.skipIf(process.env.REQUIRE_DB !== "1")(
  "the database tests must run (CI)",
  () => {
    it("DATABASE_URL points to this machine, so the database tests are not skipped", () => {
      expect(isLocalDatabase(process.env.DATABASE_URL ?? "")).toBe(true);
    });
  },
);
