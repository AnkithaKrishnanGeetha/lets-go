import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { requestPlanB } = vi.hoisted(() => ({ requestPlanB: vi.fn() }));
vi.mock("@/server/planb/requestPlanB", () => ({ requestPlanB }));
const { log } = vi.hoisted(() => ({ log: vi.fn() }));
vi.mock("@/server/logging/log", () => ({ log }));

import { currentRequestId } from "@/server/logging/requestContext";
import { apiErrorSchema } from "@/shared/apiError";
import { planBResponseSchema } from "@/shared/planBApi";
import { POST } from "./route";

const token = "A".repeat(43);
const requestId = "3f1c2a52-8d0e-4f6b-9a5e-0d6d7c0b1a11";
const body = {
  disruption: { type: "rain" },
  location: { lat: 49.4, lng: 8.69 },
  now: { day: "2030-06-14", time: "09:00" },
};
const okResponse = {
  requestId,
  affectedActivity: null,
  options: [],
  refreshCount: 0,
};

function post(json: unknown, headers: Record<string, string> = {}) {
  return POST(
    new Request(`http://localhost/api/v1/trips/${token}/plan-b`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: typeof json === "string" ? json : JSON.stringify(json),
    }),
    { params: Promise.resolve({ token }) },
  );
}

async function errorOf(response: Response) {
  return apiErrorSchema.parse(await response.json()).error;
}

describe("POST /api/v1/trips/{token}/plan-b", () => {
  afterEach(() => vi.unstubAllEnvs());

  beforeEach(() => {
    vi.stubEnv("PLAN_B_ENABLED", "true");
    log.mockReset();
    requestPlanB.mockReset();
    requestPlanB.mockResolvedValue({ kind: "ok", response: okResponse });
  });

  it.each([undefined, "", "false", "1", "TRUE", "yes", " true"])(
    'is off unless PLAN_B_ENABLED is exactly "true" (value: %s): 404, nothing read, no service call',
    async (value) => {
      if (value === undefined) vi.stubEnv("PLAN_B_ENABLED", undefined);
      else vi.stubEnv("PLAN_B_ENABLED", value);
      const response = await post(body);
      expect(response.status).toBe(404);
      expect((await errorOf(response)).code).toBe("not_found");
      expect(requestPlanB).not.toHaveBeenCalled();
    },
  );

  it("is off even for a bad body: the flag is checked before anything is read", async () => {
    vi.stubEnv("PLAN_B_ENABLED", "false");
    expect((await post("{nope")).status).toBe(404);
    expect((await post(body, { "Content-Type": "text/plain" })).status).toBe(
      404,
    );
  });

  it("answers 429 with rate_limited and a Retry-After header when the service says so", async () => {
    requestPlanB.mockResolvedValue({
      kind: "rate_limited",
      retryAfterSeconds: 123,
    });
    const response = await post(body);
    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("123");
    const error = await errorOf(response);
    expect(error.code).toBe("rate_limited");
    expect(error.message).toMatch(/wait a few minutes/i);
  });

  it("returns 200 with the response and passes the token and the checked body to the service", async () => {
    const response = await post(body);
    expect(response.status).toBe(200);
    expect(planBResponseSchema.parse(await response.json())).toEqual(
      okResponse,
    );
    expect(requestPlanB).toHaveBeenCalledWith(token, body);
  });

  it("runs the service inside the request ID, so the engine's log lines carry it (F8)", async () => {
    let idInside: string | undefined;
    requestPlanB.mockImplementation(async () => {
      idInside = currentRequestId();
      return { kind: "ok", response: okResponse };
    });
    await post(body);
    expect(idInside).toBeDefined();
  });

  it("answers 404 not_found for an unknown token", async () => {
    requestPlanB.mockResolvedValue({ kind: "not_found" });
    const response = await post(body);
    expect(response.status).toBe(404);
    expect((await errorOf(response)).code).toBe("not_found");
  });

  it("answers 400 outside_trip_dates with a message that points to editing the trip", async () => {
    requestPlanB.mockResolvedValue({ kind: "outside_trip_dates" });
    const response = await post(body);
    expect(response.status).toBe(400);
    const error = await errorOf(response);
    expect(error.code).toBe("outside_trip_dates");
    expect(error.message).toMatch(/edit your trip/);
  });

  it("answers 400 refresh_limit_reached with the REQ-2.5 message", async () => {
    requestPlanB.mockResolvedValue({ kind: "refresh_limit_reached" });
    const response = await post(body);
    expect(response.status).toBe(400);
    const error = await errorOf(response);
    expect(error.code).toBe("refresh_limit_reached");
    expect(error.message).toBe(
      "That's all we found nearby. Try a different reason or location.",
    );
  });

  it("answers 400 invalid_request with the field for a refused affected activity or refresh", async () => {
    requestPlanB.mockResolvedValue({
      kind: "invalid",
      path: "affectedActivity",
      message: "That activity is not on today's plan.",
    });
    const response = await post(body);
    expect(response.status).toBe(400);
    const error = await errorOf(response);
    expect(error.code).toBe("invalid_request");
    expect(error.issues).toEqual([
      {
        path: "affectedActivity",
        message: "That activity is not on today's plan.",
      },
    ]);
  });

  it("answers 400 with field messages for a bad body and never calls the service", async () => {
    const response = await post({ ...body, disruption: { type: "free_text" } });
    expect(response.status).toBe(400);
    const error = await errorOf(response);
    expect(error.issues?.[0].message).toBe(
      "Choose a reason or describe what happened",
    );
    expect(requestPlanB).not.toHaveBeenCalled();
  });

  it("answers 400 for invalid JSON, 415 for another content type and 413 for a large body", async () => {
    expect((await post("{nope")).status).toBe(400);
    expect((await post(body, { "Content-Type": "text/plain" })).status).toBe(
      415,
    );
    expect((await post("x".repeat(11 * 1024))).status).toBe(413);
    expect(requestPlanB).not.toHaveBeenCalled();
  });

  it("answers a generic 500 and logs only the file, function and an error code when the service throws", async () => {
    requestPlanB.mockRejectedValue(new Error("secret place name Café Rossi"));
    const response = await post(body);
    expect(response.status).toBe(500);
    const error = await errorOf(response);
    expect(error.code).toBe("server_error");
    expect(JSON.stringify(error)).not.toContain("Rossi");
    expect(JSON.stringify(log.mock.calls)).not.toContain("Rossi");
  });
});
