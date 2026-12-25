import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  pingDatabase: vi.fn(),
  countTrips: vi.fn(),
  tripsSavedPerDay: vi.fn(),
  planBRequestsPerDay: vi.fn(),
  countPlanB: vi.fn(),
  countMigrations: vi.fn(),
}));
vi.mock("@/server/db/healthQueries", () => ({ pingDatabase: db.pingDatabase }));
vi.mock("@/server/db/systemQueries", () => ({
  countTrips: db.countTrips,
  tripsSavedPerDay: db.tripsSavedPerDay,
  planBRequestsPerDay: db.planBRequestsPerDay,
  countPlanB: db.countPlanB,
  countMigrations: db.countMigrations,
}));
const { log } = vi.hoisted(() => ({ log: vi.fn() }));
vi.mock("@/server/logging/log", () => ({ log }));

import { systemStatusSchema } from "@/shared/systemApi";
import { DATABASE_TIMEOUT_MS } from "@/server/db/withTimeout";
import { fillActivity, getSystemStatus } from "./getSystemStatus";

const NOW = new Date("2026-12-25T10:30:00Z");

describe("fillActivity", () => {
  it("gives the last 14 UTC days, oldest first, with 0 for days without rows", () => {
    const days = fillActivity(
      NOW,
      [
        { day: "2026-12-25", count: 2 },
        { day: "2026-12-12", count: 1 },
      ],
      [{ day: "2026-12-20", count: 3 }],
    );
    expect(days).toHaveLength(14);
    expect(days[0]).toEqual({
      day: "2026-12-12",
      tripsSaved: 1,
      planBRequests: 0,
    });
    expect(days[13]).toEqual({
      day: "2026-12-25",
      tripsSaved: 2,
      planBRequests: 0,
    });
    expect(days.find((d) => d.day === "2026-12-20")?.planBRequests).toBe(3);
    expect(days.map((d) => d.day)).toEqual([...days.map((d) => d.day)].sort());
  });

  it("ignores rows outside the 14 days", () => {
    const days = fillActivity(NOW, [{ day: "2026-12-11", count: 9 }], []);
    expect(days.every((d) => d.tripsSaved === 0)).toBe(true);
  });
});

describe("getSystemStatus", () => {
  beforeEach(() => {
    Object.values(db).forEach((fn) => fn.mockReset());
    log.mockReset();
    db.pingDatabase.mockResolvedValue(undefined);
    db.countTrips.mockResolvedValue({ stored: 5, dueForDeletion7d: 1 });
    db.tripsSavedPerDay.mockResolvedValue([{ day: "2026-12-25", count: 2 }]);
    db.planBRequestsPerDay.mockResolvedValue([]);
    db.countPlanB.mockResolvedValue({ requested: 7, accepted: 3 });
    db.countMigrations.mockResolvedValue({
      applied: 11,
      latestMillis: Date.UTC(2026, 11, 24, 12),
    });
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.useRealTimers();
  });

  it("collects every figure when the database answers", async () => {
    vi.stubEnv("RATE_LIMIT_PLAN_B_MAX", "50");
    vi.stubEnv("RATE_LIMIT_PLACES_MAX", "300");

    const status = systemStatusSchema.parse(await getSystemStatus(NOW));

    expect(status.database.status).toBe("ok");
    expect(status.database.answerMs).toBeGreaterThanOrEqual(0);
    expect(status.migrations).toEqual({
      applied: 11,
      latestAt: "2026-12-24T12:00:00.000Z",
    });
    expect(status.trips).toEqual({ stored: 5, dueForDeletion7d: 1 });
    expect(status.planB).toEqual({ requested: 7, accepted: 3 });
    expect(status.activity?.[13]).toEqual({
      day: "2026-12-25",
      tripsSaved: 2,
      planBRequests: 0,
    });
    expect(status.rateLimits).toEqual({
      planBPer10Min: 50,
      placesPerMinute: 300,
    });
  });

  it("asks for deletion dates up to today + 6 (deleted once the date has passed) and activity from 13 days back (UTC)", async () => {
    await getSystemStatus(NOW);
    // 25 Dec + 6 = 31 Dec: a trip dated 1 Jan (today + 7) is deleted on 2 Jan, outside the 7 days.
    expect(db.countTrips).toHaveBeenCalledWith("2026-12-31");
    expect(db.tripsSavedPerDay).toHaveBeenCalledWith(
      new Date("2026-12-12T00:00:00Z"),
    );
    expect(db.planBRequestsPerDay).toHaveBeenCalledWith(
      new Date("2026-12-12T00:00:00Z"),
    );
  });

  it("shows no latest migration when none was applied", async () => {
    db.countMigrations.mockResolvedValue({ applied: 0, latestMillis: null });
    const status = await getSystemStatus(NOW);
    expect(status.migrations).toEqual({ applied: 0, latestAt: null });
  });

  it("reports the database as failed with null figures, logging only the code", async () => {
    db.pingDatabase.mockRejectedValue(
      Object.assign(
        new Error("connect postgres://u:secret-password@db.example.com/x"),
        { code: "ECONNREFUSED" },
      ),
    );

    const status = systemStatusSchema.parse(await getSystemStatus(NOW));

    expect(status).toEqual({
      database: { status: "failed", answerMs: null },
      migrations: null,
      trips: null,
      activity: null,
      planB: null,
      rateLimits: { planBPer10Min: 10, placesPerMinute: 60 },
    });
    expect(db.countTrips).not.toHaveBeenCalled();
    expect(
      log.mock.calls.filter(([, event]) => event === "system_status_failed"),
    ).toEqual([
      ["error", "system_status_failed", { errorCode: "ECONNREFUSED" }],
    ]);
    expect(JSON.stringify(log.mock.calls)).not.toContain("secret-password");
  });

  it("reports the database as failed after 5 seconds when it never answers", async () => {
    vi.useFakeTimers();
    db.pingDatabase.mockReturnValue(new Promise(() => {}));

    const result = getSystemStatus(NOW);
    await vi.advanceTimersByTimeAsync(DATABASE_TIMEOUT_MS - 1);
    expect(log).not.toHaveBeenCalledWith(
      "error",
      "system_status_failed",
      expect.anything(),
    );
    await vi.advanceTimersByTimeAsync(1);

    const status = await result;
    expect(status.database).toEqual({ status: "failed", answerMs: null });
    expect(status.trips).toBeNull();
    expect(log).toHaveBeenCalledWith("error", "system_status_failed", {
      errorCode: "TimeoutError",
    });
  });

  it("reports failed when a figure query hangs after the database answered", async () => {
    vi.useFakeTimers();
    db.countMigrations.mockReturnValue(new Promise(() => {}));
    const result = getSystemStatus(NOW);
    await vi.advanceTimersByTimeAsync(DATABASE_TIMEOUT_MS);
    expect((await result).database.status).toBe("failed");
  });

  it("reports failed when a figure query fails after the database answered", async () => {
    db.countPlanB.mockRejectedValue(
      Object.assign(new Error("x"), { code: "42P01" }),
    );
    const status = await getSystemStatus(NOW);
    expect(status.database.status).toBe("failed");
    expect(status.planB).toBeNull();
  });
});
