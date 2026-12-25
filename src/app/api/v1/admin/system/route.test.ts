import { createHash } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { getSystemStatus } = vi.hoisted(() => ({ getSystemStatus: vi.fn() }));
vi.mock("@/server/system/getSystemStatus", () => ({ getSystemStatus }));
const { log } = vi.hoisted(() => ({ log: vi.fn() }));
vi.mock("@/server/logging/log", () => ({ log }));

import { apiErrorSchema } from "@/shared/apiError";
import { systemStatusSchema, type SystemStatus } from "@/shared/systemApi";
import { GET } from "./route";

// A fake key for tests only.
const KEY = "route-test-owner-key-" + "r".repeat(40);

const STATUS: SystemStatus = {
  database: { status: "ok", answerMs: 12 },
  migrations: { applied: 11, latestAt: "2026-12-24T12:00:00.000Z" },
  trips: { stored: 5, dueForDeletion7d: 1 },
  activity: Array.from({ length: 14 }, (_, i) => ({
    day: `2026-12-${String(12 + i).padStart(2, "0")}`,
    tripsSaved: i % 2,
    planBRequests: 0,
  })),
  planB: { requested: 7, accepted: 3 },
  rateLimits: { planBPer10Min: 10, placesPerMinute: 60 },
};

function get(headers: Record<string, string> = {}, query = "") {
  return GET(
    new Request(`http://localhost/api/v1/admin/system${query}`, { headers }),
  );
}

async function expectGenericNotFound(response: Response) {
  expect(response.status).toBe(404);
  const body = apiErrorSchema.parse(await response.json());
  expect(body.error.code).toBe("not_found");
  expect(getSystemStatus).not.toHaveBeenCalled();
}

describe("GET /api/v1/admin/system", () => {
  beforeEach(() => {
    vi.stubEnv(
      "ADMIN_KEY_HASH",
      createHash("sha256").update(KEY).digest("hex"),
    );
    getSystemStatus.mockReset();
    getSystemStatus.mockResolvedValue(STATUS);
    log.mockReset();
  });
  afterEach(() => vi.unstubAllEnvs());

  it("answers 200 with the figures for the right key", async () => {
    const response = await get({ authorization: `Bearer ${KEY}` });
    expect(response.status).toBe(200);
    expect(systemStatusSchema.parse(await response.json())).toEqual(STATUS);
  });

  it("answers 200 for the right key with a lowercase scheme (HTTP scheme names ignore case, B-5)", async () => {
    const response = await get({ authorization: `bearer ${KEY}` });
    expect(response.status).toBe(200);
  });

  it("answers the same 404 without a header or with a wrong key", async () => {
    await expectGenericNotFound(await get());
    await expectGenericNotFound(
      await get({ authorization: `Bearer wrong-${KEY}` }),
    );
    await expectGenericNotFound(
      await get({ authorization: `bearer wrong-${KEY}` }),
    );
  });

  it("answers 404 for a key in the query string (only the header counts)", async () => {
    await expectGenericNotFound(await get({}, `?key=${KEY}`));
  });

  it("answers 404 even with a key when ADMIN_KEY_HASH is not set (dashboard off)", async () => {
    vi.stubEnv("ADMIN_KEY_HASH", "");
    await expectGenericNotFound(await get({ authorization: `Bearer ${KEY}` }));
  });

  it("never writes the key to the log", async () => {
    await get({ authorization: `Bearer ${KEY}` });
    await get({ authorization: `Bearer wrong-${KEY}` });
    getSystemStatus.mockRejectedValue(new Error("boom"));
    await get({ authorization: `Bearer ${KEY}` });
    expect(log).toHaveBeenCalled();
    expect(JSON.stringify(log.mock.calls)).not.toContain(KEY);
  });

  it("answers the generic 500 and logs route_failed on an unexpected error", async () => {
    getSystemStatus.mockRejectedValue(new Error("boom"));
    const response = await get({ authorization: `Bearer ${KEY}` });
    expect(response.status).toBe(500);
    expect(apiErrorSchema.parse(await response.json()).error.code).toBe(
      "server_error",
    );
    expect(log).toHaveBeenCalledWith("error", "route_failed", {
      file: "app/api/v1/admin/system/route.ts",
      function: "GET",
      errorCode: "Error",
    });
  });
});

describe("systemStatusSchema", () => {
  it("refuses any extra field, so nothing else can reach the answer", () => {
    expect(
      systemStatusSchema.safeParse({ ...STATUS, destinations: ["Rome"] })
        .success,
    ).toBe(false);
    expect(
      systemStatusSchema.safeParse({
        ...STATUS,
        trips: { ...STATUS.trips, names: ["x"] },
      }).success,
    ).toBe(false);
  });

  it("needs exactly 14 activity days", () => {
    expect(
      systemStatusSchema.safeParse({
        ...STATUS,
        activity: STATUS.activity?.slice(1),
      }).success,
    ).toBe(false);
  });
});
