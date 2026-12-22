import { beforeEach, describe, expect, it, vi } from "vitest";

const { getTripWeather } = vi.hoisted(() => ({ getTripWeather: vi.fn() }));
vi.mock("@/server/trips/getTripWeather", () => ({ getTripWeather }));
const { log } = vi.hoisted(() => ({ log: vi.fn() }));
vi.mock("@/server/logging/log", () => ({ log }));

import { currentRequestId } from "@/server/logging/requestContext";
import { apiErrorSchema } from "@/shared/apiError";
import { getWeatherResponseSchema } from "@/shared/weatherApi";
import { GET } from "./route";

const token = "A".repeat(43);
const forecast = {
  status: "available",
  hourly: [
    {
      hour: "09:00",
      temperatureC: 18,
      precipitationProbability: 60,
      condition: "rain",
    },
  ],
  rainLikely: [{ name: "Zoo", time: "09:30" }],
};

function get(query: string) {
  return GET(
    new Request(`http://localhost/api/v1/trips/${token}/weather${query}`),
    { params: Promise.resolve({ token }) },
  );
}

describe("GET /api/v1/trips/{token}/weather", () => {
  beforeEach(() => {
    log.mockReset();
    getTripWeather.mockReset();
    getTripWeather.mockResolvedValue(forecast);
  });

  it("returns 200 with the forecast and asks for the token and date", async () => {
    const response = await get("?date=2030-06-14");
    expect(response.status).toBe(200);
    expect(getWeatherResponseSchema.parse(await response.json())).toEqual(
      forecast,
    );
    expect(getTripWeather).toHaveBeenCalledWith(token, "2030-06-14");
  });

  it.each([
    ["no date", ""],
    ["a bad date", "?date=tomorrow"],
    ["an impossible date", "?date=2030-02-30"],
    ["only an unknown parameter", "?x=1"],
  ])(
    "answers 400 for %s, without calling the server code",
    async (_n, query) => {
      const response = await get(query);
      expect(response.status).toBe(400);
      expect(apiErrorSchema.parse(await response.json()).error.code).toBe(
        "invalid_request",
      );
      expect(getTripWeather).not.toHaveBeenCalled();
    },
  );

  it("answers 404 when there is no such trip or day", async () => {
    getTripWeather.mockResolvedValue(null);
    const response = await get("?date=2030-06-14");
    expect(response.status).toBe(404);
    expect(apiErrorSchema.parse(await response.json()).error.code).toBe(
      "not_found",
    );
  });

  it("answers a generic 500 and leaks nothing when it fails", async () => {
    getTripWeather.mockRejectedValue(new Error("SHARE_TOKEN_SECRET missing"));
    const response = await get("?date=2030-06-14");
    expect(response.status).toBe(500);
    expect(JSON.stringify(await response.json())).not.toContain("SECRET");
    expect(log).toHaveBeenCalledWith("error", "route_failed", {
      file: "app/api/v1/trips/[token]/weather/route.ts",
      function: "GET",
      errorCode: "Error",
    });
    expect(JSON.stringify(log.mock.calls)).not.toContain(token);
  });

  it("refuses to send a field that is not in the response schema", async () => {
    getTripWeather.mockResolvedValue({ ...forecast, token });
    const response = await get("?date=2030-06-14");
    expect(response.status).toBe(500);
    expect(JSON.stringify(await response.json())).not.toContain(token);
  });

  it("runs the whole request inside a request ID", async () => {
    let seen: string | undefined;
    getTripWeather.mockImplementation(async () => {
      seen = currentRequestId();
      return forecast;
    });
    await get("?date=2030-06-14");
    expect(seen).toMatch(/^[0-9a-f-]{36}$/);
  });
});
