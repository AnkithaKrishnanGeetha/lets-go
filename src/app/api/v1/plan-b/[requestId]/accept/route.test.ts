import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { acceptPlanB } = vi.hoisted(() => ({ acceptPlanB: vi.fn() }));
vi.mock("@/server/planb/acceptPlanB", () => ({ acceptPlanB }));

import { currentRequestId } from "@/server/logging/requestContext";
import { apiErrorSchema } from "@/shared/apiError";
import { acceptPlanBResponseSchema } from "@/shared/planBApi";
import { POST } from "./route";

const token = "A".repeat(43);
const requestId = "3f1c2a52-8d0e-4f6b-9a5e-0d6d7c0b1a11";
const body = {
  optionId: "0b6f6c3e-7a35-4c21-9d0e-3f1b9a3a2f11",
  now: { day: "2030-06-14", time: "10:30" },
  affectedActivityId: null,
};
const activity = {
  day: "2030-06-14",
  time: "10:30",
  name: "Technik Museum",
  type: "indoor",
  isPlanB: true,
};

function post(
  json: unknown,
  options: { headers?: Record<string, string>; id?: string } = {},
) {
  const headers = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
    ...options.headers,
  };
  const id = options.id ?? requestId;
  return POST(
    new Request(`http://localhost/api/v1/plan-b/${id}/accept`, {
      method: "POST",
      headers,
      body: typeof json === "string" ? json : JSON.stringify(json),
    }),
    { params: Promise.resolve({ requestId: id }) },
  );
}

async function errorOf(response: Response) {
  return apiErrorSchema.parse(await response.json()).error;
}

describe("POST /api/v1/plan-b/{requestId}/accept", () => {
  afterEach(() => vi.unstubAllEnvs());

  beforeEach(() => {
    vi.stubEnv("PLAN_B_ENABLED", "true");
    acceptPlanB.mockReset();
    acceptPlanB.mockResolvedValue({ kind: "ok", activity });
  });

  it.each([undefined, "", "false", "1", "TRUE"])(
    'is off unless PLAN_B_ENABLED is exactly "true" (value: %s): 404, no service call',
    async (value) => {
      if (value === undefined) vi.stubEnv("PLAN_B_ENABLED", undefined);
      else vi.stubEnv("PLAN_B_ENABLED", value);
      const response = await post(body);
      expect(response.status).toBe(404);
      expect(acceptPlanB).not.toHaveBeenCalled();
    },
  );

  it("returns 200 with the activity and passes the header token, the path ID and the checked body", async () => {
    const response = await post(body);
    expect(response.status).toBe(200);
    expect(
      acceptPlanBResponseSchema.parse(await response.json()).activity.isPlanB,
    ).toBe(true);
    expect(acceptPlanB).toHaveBeenCalledWith(token, requestId, body);
  });

  it.each(["bearer", "BEARER"])(
    "reads the token when the scheme is written %s (HTTP scheme names ignore case, B-5)",
    async (scheme) => {
      const response = await post(body, {
        headers: { Authorization: `${scheme} ${token}` },
      });
      expect(response.status).toBe(200);
      expect(acceptPlanB).toHaveBeenCalledWith(token, requestId, body);
    },
  );

  it("runs the service inside withRequestId (F8)", async () => {
    let seen: string | undefined;
    acceptPlanB.mockImplementation(async () => {
      seen = currentRequestId();
      return { kind: "ok", activity };
    });
    await post(body);
    expect(seen).toMatch(/\S/);
  });

  it.each([
    ["no header", undefined],
    ["empty bearer", "Bearer "],
    ["wrong scheme", `Basic ${token}`],
    ["token only", token],
    ["two parts", `Bearer ${token} extra`],
  ])("answers 404 without calling the service: %s", async (_name, header) => {
    const response = header
      ? await post(body, { headers: { Authorization: header } })
      : await POST(
          new Request(`http://localhost/api/v1/plan-b/${requestId}/accept`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          }),
          { params: Promise.resolve({ requestId }) },
        );
    expect(response.status).toBe(404);
    expect((await errorOf(response)).code).toBe("not_found");
    expect(acceptPlanB).not.toHaveBeenCalled();
  });

  it("answers 400 for a request ID that is not a UUID", async () => {
    const response = await post(body, { id: "not-a-uuid" });
    expect(response.status).toBe(400);
    expect((await errorOf(response)).code).toBe("invalid_request");
    expect(acceptPlanB).not.toHaveBeenCalled();
  });

  it("answers 400 with field issues for a wrong body, 400 for bad JSON, 415 for another content type, 413 for a big body", async () => {
    const wrong = await post({ optionId: "nope", now: body.now });
    expect(wrong.status).toBe(400);
    expect((await errorOf(wrong)).issues?.[0].path).toBe("optionId");
    expect((await post("{nope")).status).toBe(400);
    expect(
      (await post(body, { headers: { "Content-Type": "text/plain" } })).status,
    ).toBe(415);
    expect((await post({ ...body, pad: "x".repeat(5000) })).status).toBe(413);
    expect(acceptPlanB).not.toHaveBeenCalled();
  });

  it.each([
    [{ kind: "not_found" }, 404, "not_found"],
    [{ kind: "outside_trip_dates" }, 400, "outside_trip_dates"],
    [
      { kind: "invalid", path: "optionId", message: "Not one of the options" },
      400,
      "invalid_request",
    ],
  ])("maps the service result %j to %i %s", async (result, status, code) => {
    acceptPlanB.mockResolvedValue(result);
    const response = await post(body);
    expect(response.status).toBe(status);
    expect((await errorOf(response)).code).toBe(code);
  });

  it("answers 500 with the generic message when the service throws, without the details", async () => {
    acceptPlanB.mockRejectedValue(new Error(`secret ${token}`));
    const spies = (["log", "warn", "error"] as const).map((method) =>
      vi.spyOn(console, method).mockImplementation(() => {}),
    );
    const response = await post(body);
    expect(response.status).toBe(500);
    const text = JSON.stringify(await response.json());
    expect(text).not.toContain(token);
    const logged = spies.flatMap((spy) => spy.mock.calls.flat()).join("\n");
    expect(logged).not.toContain(token);
    spies.forEach((spy) => spy.mockRestore());
  });
});
