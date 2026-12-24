import { afterEach, describe, expect, it, vi } from "vitest";

const CLOUD =
  "postgresql://postgres.ref@aws-0-eu-central-1.pooler.supabase.com:5432/postgres?sslmode=verify-full";

// A fresh copy of the module each time, because getDb keeps one client per process.
async function freshGetDb() {
  vi.resetModules();
  return (await import("./client")).getDb;
}

describe("getDb", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("refuses a cloud database without DATABASE_CA_CERT, with the stable code database_ca_missing", async () => {
    vi.stubEnv("DATABASE_URL", CLOUD);
    vi.stubEnv("DATABASE_CA_CERT", "");
    const getDb = await freshGetDb();

    expect(getDb).toThrow(
      expect.objectContaining({
        code: "database_ca_missing",
        message: "DATABASE_CA_CERT is required for a cloud database",
      }),
    );
  });

  it("refuses a cloud database with a DATABASE_CA_CERT that is not a certificate, with the code database_ca_invalid", async () => {
    vi.stubEnv("DATABASE_URL", CLOUD);
    vi.stubEnv("DATABASE_CA_CERT", "not-a-certificate");
    const getDb = await freshGetDb();

    expect(getDb).toThrow(
      expect.objectContaining({ code: "database_ca_invalid" }),
    );
  });
});
