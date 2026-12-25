import { describe, expect, it } from "vitest";
import { isLocalDatabase } from "./localDatabase";
import { pingDatabase } from "./healthQueries";

// Database test: runs against the LOCAL Supabase database only (skipped otherwise; CI requires it).
const url = process.env.DATABASE_URL ?? "";

describe.skipIf(!isLocalDatabase(url))("pingDatabase (local Supabase)", () => {
  it("succeeds when the database answers", async () => {
    await expect(pingDatabase()).resolves.toBeUndefined();
  });
});
