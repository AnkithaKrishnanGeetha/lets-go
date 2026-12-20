import { beforeEach, describe, expect, it, vi } from "vitest";

const { createTrip } = vi.hoisted(() => ({ createTrip: vi.fn() }));
vi.mock("@/server/trips/createTrip", () => ({ createTrip }));
const { log } = vi.hoisted(() => ({ log: vi.fn() }));
vi.mock("@/server/logging/log", () => ({ log }));

import { currentRequestId } from "@/server/logging/requestContext";
import { apiErrorSchema } from "@/shared/apiError";
import { createTripResponseSchema } from "@/shared/tripApi";
import { POST } from "./route";

const validBody = {
  destination: {
    name: "Heidelberg",
    placeId: "place-hd",
    location: { lat: 49.4, lng: 8.69 },
  },
  startDate: "2030-06-14",
  endDate: "2030-06-16",
  group: { adults: 2, childrenAges: [5, 8] },
};
const tokens = { ownerToken: "A".repeat(43), shareToken: "B".repeat(43) };

function post(body: unknown, headers: Record<string, string> = {}) {
  return POST(
    new Request("http://localhost/api/v1/trips", {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

describe("POST /api/v1/trips", () => {
  beforeEach(() => {
    createTrip.mockReset();
    log.mockReset();
    createTrip.mockResolvedValue(tokens);
  });

  it("saves a valid trip and returns 201 with the two tokens", async () => {
    const response = await post(validBody);

    expect(response.status).toBe(201);
    const body = await response.json();
    expect(createTripResponseSchema.parse(body)).toEqual(tokens);
  });

  it("passes the parsed trip on, with defaults applied", async () => {
    await post(validBody);

    expect(createTrip).toHaveBeenCalledTimes(1);
    expect(createTrip.mock.calls[0][0]).toMatchObject({
      transport: "walking_public_transport",
      autoDeleteAfterTrip: false,
      activities: [],
    });
  });

  it("answers 400 with the clear message when no destination is chosen", async () => {
    const { destination: _destination, ...withoutDestination } = validBody;
    void _destination;

    const response = await post(withoutDestination);

    expect(response.status).toBe(400);
    const body = apiErrorSchema.parse(await response.json());
    expect(body.error.code).toBe("invalid_request");
    expect(body.error.message).toBe(
      "Please choose a destination from the list",
    );
    expect(body.error.issues).toContainEqual({
      path: "destination",
      message: "Please choose a destination from the list",
    });
    expect(createTrip).not.toHaveBeenCalled();
  });

  it("answers 400, not 500, for an end date whose deletion date would pass year 9999", async () => {
    const response = await post({
      ...validBody,
      startDate: "9999-12-14",
      endDate: "9999-12-15",
    });
    expect(response.status).toBe(400);
    expect(apiErrorSchema.parse(await response.json()).error.message).toBe(
      "That end date is too far in the future",
    );
    expect(createTrip).not.toHaveBeenCalled();
  });

  it("answers 400 for a trip longer than 14 days", async () => {
    const response = await post({ ...validBody, endDate: "2030-06-30" });
    expect(response.status).toBe(400);
    expect(apiErrorSchema.parse(await response.json()).error.message).toBe(
      "Trips can be up to 14 days",
    );
    expect(createTrip).not.toHaveBeenCalled();
  });

  it("never echoes the submitted values in an error", async () => {
    const response = await post({
      ...validBody,
      group: { adults: "secret-value-123", childrenAges: [] },
    });
    expect(response.status).toBe(400);
    expect(JSON.stringify(await response.json())).not.toContain(
      "secret-value-123",
    );
  });

  it.each([
    ["invalid JSON", "{not json"],
    ["an empty body", ""],
    ["an array", "[]"],
    ["null", "null"],
    ["a string", '"hello"'],
  ])("answers 400 for %s", async (_name, body) => {
    const response = await post(body);
    expect(response.status).toBe(400);
    expect(apiErrorSchema.parse(await response.json()).error.code).toBe(
      "invalid_request",
    );
    expect(createTrip).not.toHaveBeenCalled();
  });

  it("answers 413 when the body is larger than 100 KB (by content-length)", async () => {
    const response = await post(validBody, {
      "content-length": String(100 * 1024 + 1),
    });
    expect(response.status).toBe(413);
    expect(createTrip).not.toHaveBeenCalled();
  });

  it("answers 413 when a body without a content-length turns out to be larger than 100 KB", async () => {
    const big = JSON.stringify({
      ...validBody,
      padding: "x".repeat(101 * 1024),
    });
    const response = await POST(
      new Request("http://localhost/api/v1/trips", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: new ReadableStream({
          start(controller) {
            controller.enqueue(new TextEncoder().encode(big));
            controller.close();
          },
        }),
        // @ts-expect-error duplex is required by Node for streaming bodies
        duplex: "half",
      }),
    );
    expect(response.status).toBe(413);
    expect(createTrip).not.toHaveBeenCalled();
  });

  it("accepts a body of exactly 100 KB", async () => {
    const base = JSON.stringify({ ...validBody, padding: "" });
    const exact = JSON.stringify({
      ...validBody,
      padding: "x".repeat(100 * 1024 - base.length),
    });
    expect(new TextEncoder().encode(exact).length).toBe(100 * 1024);

    const response = await post(exact);

    expect(response.status).toBe(201);
  });

  it("answers 415 when the content type is not application/json", async () => {
    for (const type of ["text/plain", "application/x-www-form-urlencoded"]) {
      const response = await post(validBody, { "content-type": type });
      expect(response.status).toBe(415);
      expect(apiErrorSchema.parse(await response.json()).error.code).toBe(
        "invalid_request",
      );
    }
    expect(createTrip).not.toHaveBeenCalled();
  });

  it("answers 415 when there is no content type at all", async () => {
    const response = await POST(
      new Request("http://localhost/api/v1/trips", {
        method: "POST",
        body: JSON.stringify(validBody),
      }),
    );
    // A string body makes the runtime add text/plain, which is refused too.
    expect(response.status).toBe(415);
  });

  it("accepts application/json with a charset, in any letter case", async () => {
    const response = await post(validBody, {
      "content-type": "Application/JSON; charset=utf-8",
    });
    expect(response.status).toBe(201);
  });

  it("logs an unexpected failure with file and function only, never its message", async () => {
    createTrip.mockRejectedValue(new Error("password=hunter2"));
    await post(validBody);
    expect(log).toHaveBeenCalledWith("error", "route_failed", {
      file: "app/api/v1/trips/route.ts",
      function: "POST",
      errorCode: "Error",
    });
    expect(JSON.stringify(log.mock.calls)).not.toContain("hunter2");
  });

  it("logs when the response schema refuses an output", async () => {
    createTrip.mockResolvedValue({ ...tokens, ownerTokenHash: "abc" });
    await post(validBody);
    expect(log).toHaveBeenCalledWith(
      "error",
      "route_failed",
      expect.objectContaining({ function: "POST" }),
    );
  });

  it("answers a generic 500 and leaks nothing when saving fails", async () => {
    createTrip.mockRejectedValue(
      new Error(
        "connection to db.secret-host.example failed, password=hunter2",
      ),
    );

    const response = await post(validBody);

    expect(response.status).toBe(500);
    const text = JSON.stringify(await response.json());
    expect(apiErrorSchema.safeParse(JSON.parse(text)).success).toBe(true);
    expect(text).not.toContain("secret-host");
    expect(text).not.toContain("hunter2");
  });

  it("never returns a field that is not in the response schema (a hash cannot leak)", async () => {
    createTrip.mockResolvedValue({ ...tokens, ownerTokenHash: "abc" });
    const response = await post(validBody);
    expect(response.status).toBe(500); // strict schema refuses the extra field
    expect(JSON.stringify(await response.json())).not.toContain("abc");
  });

  it("runs the whole request inside a request ID", async () => {
    let seen: string | undefined;
    createTrip.mockImplementation(async () => {
      seen = currentRequestId();
      return tokens;
    });

    await post(validBody);

    expect(seen).toMatch(/^[0-9a-f-]{36}$/);
  });
});
