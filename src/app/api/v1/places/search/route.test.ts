import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { searchDestinations } = vi.hoisted(() => ({
  searchDestinations: vi.fn(),
}));
vi.mock("@/server/providers/places", () => ({ searchDestinations }));
const { checkRateLimit } = vi.hoisted(() => ({ checkRateLimit: vi.fn() }));
vi.mock("@/server/ratelimit/rateLimit", () => ({ checkRateLimit }));
const { log } = vi.hoisted(() => ({ log: vi.fn() }));
vi.mock("@/server/logging/log", () => ({ log }));

import { apiErrorSchema } from "@/shared/apiError";
import { searchPlacesResponseSchema } from "@/shared/placesApi";
import { GET } from "./route";

const heidelberg = {
  name: "Heidelberg",
  placeId: "p1",
  location: { lat: 49.4, lng: 8.69 },
};

function get(query: string, headers: Record<string, string> = {}) {
  return GET(
    new Request(`http://localhost/api/v1/places/search${query}`, { headers }),
  );
}

describe("GET /api/v1/places/search", () => {
  afterEach(() => vi.unstubAllEnvs());

  beforeEach(() => {
    vi.stubEnv("RATE_LIMIT_SECRET", "route-test-secret-" + "x".repeat(32));
    checkRateLimit.mockReset();
    checkRateLimit.mockResolvedValue({ allowed: true });
    searchDestinations.mockReset();
    log.mockReset();
    searchDestinations.mockResolvedValue([heidelberg]);
  });

  it("returns the places for a valid text", async () => {
    const response = await get("?q=Heidelberg");

    expect(response.status).toBe(200);
    expect(searchPlacesResponseSchema.parse(await response.json())).toEqual({
      places: [heidelberg],
    });
    expect(searchDestinations).toHaveBeenCalledWith("Heidelberg");
  });

  it("returns at most 5 places", async () => {
    searchDestinations.mockResolvedValue(Array(8).fill(heidelberg));
    const body = await (await get("?q=Heidelberg")).json();
    expect(body.places).toHaveLength(5);
  });

  it.each([
    ["no text", ""],
    ["an empty text", "?q="],
    ["2 characters", "?q=He"],
    ["81 characters", `?q=${"a".repeat(81)}`],
  ])("answers 400 for %s and makes no Google call", async (_name, query) => {
    const response = await get(query);

    expect(response.status).toBe(400);
    expect(apiErrorSchema.parse(await response.json()).error.code).toBe(
      "invalid_request",
    );
    expect(searchDestinations).not.toHaveBeenCalled();
  });

  it("answers a provider failure with the generic 500 and no details", async () => {
    searchDestinations.mockRejectedValue(new Error("secret Google detail"));

    const response = await get("?q=Heidelberg");

    expect(response.status).toBe(500);
    expect(JSON.stringify(await response.json())).not.toContain("secret");
  });

  it("never logs the typed text", async () => {
    searchDestinations.mockRejectedValue(new Error("boom"));
    await get("?q=MyPrivateHotelName");
    expect(JSON.stringify(log.mock.calls)).not.toContain("MyPrivateHotelName");
  });
  describe("rate limit (follow-up F5)", () => {
    it("counts the call against the caller's hashed IP, never the raw IP", async () => {
      await get("?q=Heidelberg", {
        "x-forwarded-for": "203.0.113.7, 10.0.0.1",
      });
      const [rule, key] = checkRateLimit.mock.calls[0];
      expect(rule).toMatchObject({ scope: "places_search", limit: 60 });
      expect(key).toMatch(/^[0-9a-f]{64}$/);
      expect(key).not.toContain("203.0.113.7");
    });

    it("works without the forwarding header (one shared bucket)", async () => {
      expect((await get("?q=Heidelberg")).status).toBe(200);
      expect(checkRateLimit).toHaveBeenCalledTimes(1);
    });

    it("answers 429 with rate_limited and Retry-After, and does not call Google", async () => {
      checkRateLimit.mockResolvedValue({
        allowed: false,
        retryAfterSeconds: 42,
      });
      const response = await get("?q=Heidelberg");
      expect(response.status).toBe(429);
      expect(response.headers.get("Retry-After")).toBe("42");
      const { error } = apiErrorSchema.parse(await response.json());
      expect(error.code).toBe("rate_limited");
      expect(error.message).toMatch(/too many searches/i);
      expect(searchDestinations).not.toHaveBeenCalled();
    });

    it("does not count a request with bad input", async () => {
      expect((await get("?q=He")).status).toBe(400);
      expect(checkRateLimit).not.toHaveBeenCalled();
    });

    it("answers 500 (fail closed) and does not call Google when the limiter fails", async () => {
      checkRateLimit.mockRejectedValue(new Error("db down"));
      expect((await get("?q=Heidelberg")).status).toBe(500);
      expect(searchDestinations).not.toHaveBeenCalled();
    });

    it("answers 500 when the secret is missing, without asking the limiter or Google", async () => {
      vi.stubEnv("RATE_LIMIT_SECRET", undefined);
      expect((await get("?q=Heidelberg")).status).toBe(500);
      expect(checkRateLimit).not.toHaveBeenCalled();
      expect(searchDestinations).not.toHaveBeenCalled();
    });
  });
});
