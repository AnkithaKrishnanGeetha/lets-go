import { beforeEach, describe, expect, it, vi } from "vitest";

const { getTripByOwnerToken, getHourlyWeather, log } = vi.hoisted(() => ({
  getTripByOwnerToken: vi.fn(),
  getHourlyWeather: vi.fn(),
  log: vi.fn(),
}));
vi.mock("./getTripByOwnerToken", () => ({ getTripByOwnerToken }));
vi.mock("@/server/providers/weather", () => ({ getHourlyWeather }));
vi.mock("@/server/logging/log", () => ({ log }));

import { ProviderError } from "@/server/providers/providerError";
import type { Trip } from "@/shared/trip";
import type { HourlyWeather } from "@/shared/weather";
import * as rainLikelyModule from "@/server/providers/rainLikely";
import { DAILY_WEATHER_TIMEOUT_MS, getTripWeather } from "./getTripWeather";

const token = "A".repeat(43);
// 14 June 2030, 12:00 Berlin time.
const now = new Date("2030-06-14T10:00:00Z");

function tripWith(activities: Trip["activities"]): { trip: Trip } {
  return {
    trip: {
      destination: {
        name: "Heidelberg",
        placeId: "place-hd",
        location: { lat: 49.4, lng: 8.69 },
      },
      startDate: "2030-06-10",
      endDate: "2030-06-30",
      group: { adults: 2, childrenAges: [] },
      transport: "walking_public_transport",
      autoDeleteAfterTrip: false,
      activities,
    },
  };
}

const rainAt = (hour: string, probability: number): HourlyWeather => ({
  hour,
  temperatureC: 15,
  precipitationProbability: probability,
  condition: "rain",
});

const activity = (
  over: Partial<Trip["activities"][number]>,
): Trip["activities"][number] => ({
  day: "2030-06-14",
  time: "10:00",
  name: "Walk",
  type: "outdoor",
  isPlanB: false,
  ...over,
});

describe("getTripWeather", () => {
  beforeEach(() => {
    getTripByOwnerToken.mockReset();
    getHourlyWeather.mockReset();
    log.mockReset();
    getTripByOwnerToken.mockResolvedValue(tripWith([]));
    getHourlyWeather.mockResolvedValue([rainAt("10:00", 80)]);
  });

  it("returns null for an unknown trip without asking for weather", async () => {
    getTripByOwnerToken.mockResolvedValue(null);
    expect(await getTripWeather(token, "2030-06-14", now)).toBeNull();
    expect(getHourlyWeather).not.toHaveBeenCalled();
  });

  it.each(["2030-06-09", "2030-07-01"])(
    "returns null for %s, a day outside the trip",
    async (date) => {
      expect(await getTripWeather(token, date, now)).toBeNull();
      expect(getHourlyWeather).not.toHaveBeenCalled();
    },
  );

  it("returns the forecast for today, using the destination's location", async () => {
    const result = await getTripWeather(token, "2030-06-14", now);
    expect(result).toEqual({
      status: "available",
      hourly: [rainAt("10:00", 80)],
      rainLikely: [],
    });
    expect(getHourlyWeather).toHaveBeenCalledWith(
      { lat: 49.4, lng: 8.69 },
      "2030-06-14",
      DAILY_WEATHER_TIMEOUT_MS,
    );
    expect(DAILY_WEATHER_TIMEOUT_MS).toBe(4000);
  });

  it("returns the forecast 7 days ahead", async () => {
    const result = await getTripWeather(token, "2030-06-21", now);
    expect(result?.status).toBe("available");
  });

  it("says too_far for 8 days ahead, without asking for weather", async () => {
    expect(await getTripWeather(token, "2030-06-22", now)).toEqual({
      status: "too_far",
      hourly: [],
      rainLikely: [],
    });
    expect(getHourlyWeather).not.toHaveBeenCalled();
  });

  it("says past for yesterday, without asking for weather", async () => {
    expect(await getTripWeather(token, "2030-06-13", now)).toEqual({
      status: "past",
      hourly: [],
      rainLikely: [],
    });
    expect(getHourlyWeather).not.toHaveBeenCalled();
  });

  it("uses Berlin's date: just after midnight in Berlin is already the next day", async () => {
    // 22:30 UTC on 13 June = 00:30 on 14 June in Berlin (summer time).
    const lateUtc = new Date("2030-06-13T22:30:00Z");
    const result = await getTripWeather(token, "2030-06-13", lateUtc);
    expect(result?.status).toBe("past");
  });

  it("flags an outdoor activity in an hour with 50% rain or more", async () => {
    getTripByOwnerToken.mockResolvedValue(
      tripWith([activity({ name: "Zoo", time: "10:30" })]),
    );
    getHourlyWeather.mockResolvedValue([rainAt("10:00", 50)]);
    const result = await getTripWeather(token, "2030-06-14", now);
    expect(result?.rainLikely).toEqual([{ name: "Zoo", time: "10:30" }]);
  });

  it("does not flag below 50%", async () => {
    getTripByOwnerToken.mockResolvedValue(tripWith([activity({})]));
    getHourlyWeather.mockResolvedValue([rainAt("10:00", 49)]);
    expect(
      (await getTripWeather(token, "2030-06-14", now))?.rainLikely,
    ).toEqual([]);
  });

  it("never flags indoor or unknown activities, activities without a time, or other days", async () => {
    getTripByOwnerToken.mockResolvedValue(
      tripWith([
        activity({ name: "Museum", type: "indoor" }),
        activity({ name: "Mystery", type: "unknown" }),
        activity({ name: "Anytime walk", time: undefined }),
        activity({ name: "Tomorrow walk", day: "2030-06-15" }),
      ]),
    );
    expect(
      (await getTripWeather(token, "2030-06-14", now))?.rainLikely,
    ).toEqual([]);
  });

  it("answers unavailable and logs only a short code when the weather fails", async () => {
    getHourlyWeather.mockRejectedValue(
      new ProviderError(
        "weather_http_500",
        "Open-Meteo said 500 for 49.4,8.69",
      ),
    );
    const result = await getTripWeather(token, "2030-06-14", now);
    expect(result).toEqual({
      status: "unavailable",
      hourly: [],
      rainLikely: [],
    });
    expect(log).toHaveBeenCalledWith("warn", "weather.error", {
      provider: "open_meteo",
      operation: "trip.weather",
      errorCode: "weather_http_500",
    });
    expect(JSON.stringify(log.mock.calls)).not.toContain("49.4");
  });

  it("lets a trip lookup failure through (the route answers 500)", async () => {
    getTripByOwnerToken.mockRejectedValue(new Error("db down"));
    await expect(getTripWeather(token, "2030-06-14", now)).rejects.toThrow(
      "db down",
    );
  });

  it("matches a 22:30 activity to the 22:00 hour, and never flags 23:00 (outside 07:00-22:00)", async () => {
    getTripByOwnerToken.mockResolvedValue(
      tripWith([
        activity({ name: "Late walk", time: "22:30" }),
        activity({ name: "Night walk", time: "23:00" }),
      ]),
    );
    getHourlyWeather.mockResolvedValue([rainAt("22:00", 90)]);
    const result = await getTripWeather(token, "2030-06-14", now);
    expect(result?.rainLikely).toEqual([{ name: "Late walk", time: "22:30" }]);
  });

  it("lists two activities with the same name and time twice (the screen matches name + time)", async () => {
    getTripByOwnerToken.mockResolvedValue(
      tripWith([activity({ name: "Walk" }), activity({ name: "Walk" })]),
    );
    const result = await getTripWeather(token, "2030-06-14", now);
    expect(result?.rainLikely).toEqual([
      { name: "Walk", time: "10:00" },
      { name: "Walk", time: "10:00" },
    ]);
  });

  it("does not turn a bug in the flagging into 'Weather unavailable': it throws and is not logged as a provider problem", async () => {
    getTripByOwnerToken.mockResolvedValue(tripWith([activity({})]));
    const spy = vi
      .spyOn(rainLikelyModule, "isRainLikely")
      .mockImplementation(() => {
        throw new TypeError("bug");
      });
    await expect(getTripWeather(token, "2030-06-14", now)).rejects.toThrow(
      "bug",
    );
    expect(log).not.toHaveBeenCalledWith(
      "warn",
      "weather.error",
      expect.anything(),
    );
    spy.mockRestore();
  });

  it("compares dates as days: the first and last day of the trip count, the day before and after do not", async () => {
    expect(await getTripWeather(token, "2030-06-10", now)).not.toBeNull();
    expect(await getTripWeather(token, "2030-06-30", now)).not.toBeNull();
    expect(await getTripWeather(token, "2030-06-09", now)).toBeNull();
    expect(await getTripWeather(token, "2030-07-01", now)).toBeNull();
  });
});
