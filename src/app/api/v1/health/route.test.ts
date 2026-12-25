import { beforeEach, describe, expect, it, vi } from "vitest";

const { checkHealth } = vi.hoisted(() => ({ checkHealth: vi.fn() }));
vi.mock("@/server/health/checkHealth", () => ({ checkHealth }));
const { log } = vi.hoisted(() => ({ log: vi.fn() }));
vi.mock("@/server/logging/log", () => ({ log }));

import { healthResponseSchema } from "@/shared/healthApi";
import { GET } from "./route";

describe("GET /api/v1/health", () => {
  beforeEach(() => {
    checkHealth.mockReset();
    log.mockReset();
  });

  it("answers 200 with only the ok status when healthy", async () => {
    checkHealth.mockResolvedValue({ status: "ok", database: "ok" });

    const response = await GET();

    expect(response.status).toBe(200);
    expect(await response.json()).toStrictEqual({
      status: "ok",
      database: "ok",
    });
  });

  it("answers 503 with only the unavailable status when the database fails", async () => {
    checkHealth.mockResolvedValue({
      status: "unavailable",
      database: "failed",
    });

    const response = await GET();

    expect(response.status).toBe(503);
    expect(await response.json()).toStrictEqual({
      status: "unavailable",
      database: "failed",
    });
  });

  it("answers the generic 500 and logs route_failed if something unexpected throws", async () => {
    checkHealth.mockRejectedValue(
      new Error("boom postgres://user:secret-password@db.example.com/postgres"),
    );

    const response = await GET();

    expect(response.status).toBe(500);
    const body = await response.text();
    expect(body).toContain("server_error");
    expect(body).not.toContain("secret-password");
    expect(log).toHaveBeenCalledWith("error", "route_failed", {
      file: "app/api/v1/health/route.ts",
      function: "GET",
      errorCode: "Error",
    });
  });
});

describe("healthResponseSchema", () => {
  it("refuses any extra field, so nothing else can reach the answer", () => {
    expect(
      healthResponseSchema.safeParse({
        status: "unavailable",
        database: "failed",
        error: "password authentication failed",
      }).success,
    ).toBe(false);
  });
});
