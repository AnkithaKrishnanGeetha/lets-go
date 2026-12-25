import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { pingDatabase } = vi.hoisted(() => ({ pingDatabase: vi.fn() }));
vi.mock("@/server/db/healthQueries", () => ({ pingDatabase }));
const { log } = vi.hoisted(() => ({ log: vi.fn() }));
vi.mock("@/server/logging/log", () => ({ log }));

import { checkHealth, DATABASE_TIMEOUT_MS } from "./checkHealth";

function failureLogs() {
  return log.mock.calls.filter(([, event]) => event === "health_check_failed");
}

describe("checkHealth", () => {
  beforeEach(() => {
    pingDatabase.mockReset();
    log.mockReset();
  });
  afterEach(() => vi.useRealTimers());

  it("is ok when the database answers", async () => {
    pingDatabase.mockResolvedValue(undefined);

    await expect(checkHealth()).resolves.toEqual({
      status: "ok",
      database: "ok",
    });
    expect(failureLogs()).toEqual([]);
  });

  it("is unavailable when the query fails, and logs only the error code", async () => {
    const error = Object.assign(
      new Error(
        "connect failed postgres://user:secret-password@db.example.com:5432/postgres",
      ),
      { code: "ECONNREFUSED" },
    );
    pingDatabase.mockRejectedValue(error);

    await expect(checkHealth()).resolves.toEqual({
      status: "unavailable",
      database: "failed",
    });
    expect(failureLogs()).toEqual([
      ["error", "health_check_failed", { errorCode: "ECONNREFUSED" }],
    ]);
    expect(JSON.stringify(log.mock.calls)).not.toContain("secret-password");
  });

  it("is unavailable after 5 seconds when the database never answers", async () => {
    vi.useFakeTimers();
    pingDatabase.mockReturnValue(new Promise(() => {}));

    const result = checkHealth();
    await vi.advanceTimersByTimeAsync(DATABASE_TIMEOUT_MS - 1);
    expect(failureLogs()).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);

    await expect(result).resolves.toEqual({
      status: "unavailable",
      database: "failed",
    });
    expect(DATABASE_TIMEOUT_MS).toBe(5_000);
    expect(failureLogs()).toEqual([
      ["error", "health_check_failed", { errorCode: "TimeoutError" }],
    ]);
  });
});
