import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearWeatherCache, getHourlyWeather, getWeatherNow } from "./weather";

const fetchMock = vi.fn();
const heidelberg = { lat: 49.4093, lng: 8.6942 };
const DAY = "2026-12-19";

/** An Open-Meteo answer for a whole day (24 hours), 0.5 °C more each hour, rain chance = hour. */
function answer(overrides: Record<string, unknown[]> = {}, day = DAY) {
  const time = Array.from(
    { length: 24 },
    (_, h) => `${day}T${String(h).padStart(2, "0")}:00`,
  );
  return {
    hourly: {
      time,
      temperature_2m: time.map((_, h) => 5 + h / 2),
      precipitation_probability: time.map((_, h) => h * 4),
      weather_code: time.map(() => 61),
      ...overrides,
    },
  };
}
function respond(body: unknown, status = 200) {
  fetchMock.mockResolvedValueOnce(
    new Response(JSON.stringify(body), { status }),
  );
}

let logged: string[];
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-18T10:00:00Z"));
  fetchMock.mockReset();
  clearWeatherCache();
  logged = [];
  vi.stubGlobal("fetch", fetchMock);
  for (const method of ["log", "warn", "error"] as const) {
    vi.spyOn(console, method).mockImplementation(
      (l: string) => void logged.push(l),
    );
  }
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("getHourlyWeather", () => {
  it("returns 16 hours from 07:00 to 22:00 with temperature, rain chance and condition", async () => {
    respond(answer());
    const hours = await getHourlyWeather(heidelberg, DAY);
    expect(hours).toHaveLength(16);
    expect(hours[0]).toEqual({
      hour: "07:00",
      temperatureC: 8.5,
      precipitationProbability: 28,
      condition: "rain",
    });
    expect(hours[15].hour).toBe("22:00");
  });

  it("drops hours of other days", async () => {
    const body = answer();
    body.hourly.time[10] = "2026-12-20T10:00";
    respond(body);
    const hours = await getHourlyWeather(heidelberg, DAY);
    expect(hours.map((h) => h.hour)).not.toContain("10:00");
  });

  it("asks only for the three fields, with rounded coordinates and the date", async () => {
    respond(answer());
    await getHourlyWeather({ lat: 49.409312, lng: 8.694187 }, DAY);
    const url = new URL(fetchMock.mock.calls[0][0]);
    expect(url.origin + url.pathname).toBe(
      "https://api.open-meteo.com/v1/forecast",
    );
    expect(url.searchParams.get("hourly")).toBe(
      "temperature_2m,precipitation_probability,weather_code",
    );
    expect(url.searchParams.get("timezone")).toBe("auto");
    expect(url.searchParams.get("start_date")).toBe(DAY);
    expect(url.searchParams.get("end_date")).toBe(DAY);
    expect(url.searchParams.get("latitude")).toBe("49.41");
    expect(url.searchParams.get("longitude")).toBe("8.69");
    expect(fetchMock.mock.calls[0][0]).not.toContain("49.409312");
  });

  it("skips an hour with a missing value and keeps the others", async () => {
    const body = answer();
    body.hourly.temperature_2m[9] = null as unknown as number;
    respond(body);
    const hours = await getHourlyWeather(heidelberg, DAY);
    expect(hours).toHaveLength(15);
    expect(hours.map((h) => h.hour)).not.toContain("09:00");
  });

  it("maps an unknown weather code to cloudy", async () => {
    const body = answer();
    body.hourly.weather_code = body.hourly.weather_code.map(() => 42);
    respond(body);
    const hours = await getHourlyWeather(heidelberg, DAY);
    expect(hours.every((h) => h.condition === "cloudy")).toBe(true);
  });

  it.each([
    ["a non-200 answer", () => respond({}, 500), "weather_http_500"],
    [
      "unequal arrays",
      () => respond(answer({ weather_code: [61, 61] })),
      "weather_bad_response",
    ],
    [
      "a rain chance of 140",
      () =>
        respond(
          answer({
            precipitation_probability: Array.from({ length: 24 }, () => 140),
          }),
        ),
      "weather_bad_response",
    ],
    [
      "a missing hourly block",
      () => respond({ nothing: true }),
      "weather_bad_response",
    ],
    [
      "text that is not JSON",
      () => fetchMock.mockResolvedValueOnce(new Response("<html>")),
      "weather_bad_response",
    ],
  ])("rejects %s with a ProviderError", async (_name, arrange, code) => {
    arrange();
    await expect(getHourlyWeather(heidelberg, DAY)).rejects.toMatchObject({
      name: "ProviderError",
      code,
    });
  });

  it("turns a timeout into weather_timeout", async () => {
    fetchMock.mockRejectedValueOnce(
      Object.assign(new Error("t"), { name: "TimeoutError" }),
    );
    await expect(getHourlyWeather(heidelberg, DAY)).rejects.toMatchObject({
      code: "weather_timeout",
    });
  });

  it.each([
    ["NaN", { lat: NaN, lng: 1 }],
    ["Infinity", { lat: Infinity, lng: 0 }],
    ["a latitude above 90", { lat: 91, lng: 0 }],
    ["a longitude below -180", { lat: 0, lng: -181 }],
  ])(
    "rejects %s as a location without calling Open-Meteo",
    async (_n, place) => {
      await expect(getHourlyWeather(place, DAY)).rejects.toMatchObject({
        code: "weather_bad_request",
      });
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it("treats an answer with no usable hour as unavailable and does not cache it", async () => {
    const empty = answer();
    empty.hourly.time = empty.hourly.time.map((t) => t.replace("T", "T9"));
    respond(empty);
    respond(answer());
    await expect(getHourlyWeather(heidelberg, DAY)).rejects.toMatchObject({
      code: "weather_no_data",
    });
    await expect(getHourlyWeather(heidelberg, DAY)).resolves.toHaveLength(16);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("gives every caller its own copy, so changing one cannot change the cache", async () => {
    respond(answer());
    const first = await getHourlyWeather(heidelberg, DAY);
    first.length = 0;
    const secondCall = await getHourlyWeather(heidelberg, DAY);
    expect(secondCall).toHaveLength(16);
    secondCall[0].temperatureC = 999;
    const third = await getHourlyWeather(heidelberg, DAY);
    expect(third[0].temperatureC).toBe(8.5);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("keeps one entry per hour, in time order, when Open-Meteo repeats or mixes hours", async () => {
    const t = (h: string) => `${DAY}T${h}:00`;
    respond({
      hourly: {
        time: [t("10"), t("09"), t("10")],
        temperature_2m: [10, 11, 12],
        precipitation_probability: [1, 2, 3],
        weather_code: [0, 0, 0],
      },
    });
    const hours = await getHourlyWeather(heidelberg, DAY);
    expect(hours.map((h) => [h.hour, h.temperatureC])).toEqual([
      ["09:00", 11],
      ["10:00", 10],
    ]);
  });

  it("waits 8 s for the daily view but only 3 s for Plan B", async () => {
    const timeout = vi.spyOn(AbortSignal, "timeout");
    respond(answer());
    await getHourlyWeather(heidelberg, DAY);
    expect(timeout).toHaveBeenLastCalledWith(8000);
    respond(answer());
    await getWeatherNow({ lat: 10, lng: 10 }, DAY, "11:30");
    expect(timeout).toHaveBeenLastCalledWith(3000);
  });

  it("rejects a date that is not real without calling Open-Meteo", async () => {
    await expect(
      getHourlyWeather(heidelberg, "2026-02-30"),
    ).rejects.toMatchObject({ code: "weather_bad_request" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  describe("cache", () => {
    it("calls Open-Meteo once for the same place and day within 30 minutes", async () => {
      respond(answer());
      await getHourlyWeather(heidelberg, DAY);
      vi.setSystemTime(new Date("2026-12-18T10:29:00Z"));
      await getHourlyWeather(heidelberg, DAY);
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });
    it("is a hit at 29:59.999 and a refetch at exactly 30:00.000", async () => {
      respond(answer());
      respond(answer());
      await getHourlyWeather(heidelberg, DAY);
      vi.setSystemTime(new Date("2026-12-18T10:29:59.999Z"));
      await getHourlyWeather(heidelberg, DAY);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      vi.setSystemTime(new Date("2026-12-18T10:30:00.000Z"));
      await getHourlyWeather(heidelberg, DAY);
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });
    it("removes expired entries before live ones when the cache is full", async () => {
      fetchMock.mockImplementation(
        async () => new Response(JSON.stringify(answer())),
      );
      const place = (i: number) => ({ lat: 10 + i * 0.1, lng: 20 });
      // 100 entries that will be expired, then 100 that are live.
      for (let i = 0; i < 100; i++) await getHourlyWeather(place(i), DAY);
      vi.setSystemTime(new Date("2026-12-18T10:31:00Z"));
      for (let i = 100; i < 200; i++) await getHourlyWeather(place(i), DAY);
      // A new entry must push out the expired ones, not a live one.
      await getHourlyWeather(place(200), DAY);
      fetchMock.mockClear();
      for (let i = 100; i <= 200; i++) await getHourlyWeather(place(i), DAY);
      expect(fetchMock).not.toHaveBeenCalled();
    });
    it("calls again after 30 minutes", async () => {
      respond(answer());
      respond(answer());
      await getHourlyWeather(heidelberg, DAY);
      vi.setSystemTime(new Date("2026-12-18T10:30:01Z"));
      await getHourlyWeather(heidelberg, DAY);
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });
    it("calls again for another place or day", async () => {
      respond(answer());
      respond(answer());
      respond(answer({}, "2026-12-20"));
      await getHourlyWeather(heidelberg, DAY);
      await getHourlyWeather({ lat: 48.14, lng: 11.58 }, DAY);
      await getHourlyWeather(heidelberg, "2026-12-20");
      expect(fetchMock).toHaveBeenCalledTimes(3);
    });
    it("shares one entry for two places 100 m apart", async () => {
      respond(answer());
      await getHourlyWeather({ lat: 49.4093, lng: 8.6942 }, DAY);
      await getHourlyWeather({ lat: 49.4101, lng: 8.6949 }, DAY);
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });
    it("does not cache a failure", async () => {
      respond({}, 500);
      respond(answer());
      await expect(getHourlyWeather(heidelberg, DAY)).rejects.toBeDefined();
      await expect(getHourlyWeather(heidelberg, DAY)).resolves.toHaveLength(16);
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });
    it("stays under its size cap and keeps working", async () => {
      fetchMock.mockImplementation(
        async () => new Response(JSON.stringify(answer())),
      );
      for (let i = 0; i < 260; i++) {
        await getHourlyWeather({ lat: 10 + i * 0.1, lng: 20 }, DAY);
      }
      // The oldest entries are gone (fetched again), the newest still cached.
      fetchMock.mockClear();
      await getHourlyWeather({ lat: 10 + 259 * 0.1, lng: 20 }, DAY);
      expect(fetchMock).not.toHaveBeenCalled();
      await getHourlyWeather({ lat: 10, lng: 20 }, DAY);
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });
  });

  it("logs no coordinates", async () => {
    respond(answer());
    await getHourlyWeather(heidelberg, DAY);
    const text = logged.join("\n");
    expect(text).toContain("weather.fetch");
    expect(text).not.toContain("49.4");
    expect(text).not.toContain("8.69");
  });
});

describe("getWeatherNow", () => {
  it("returns temperature and rain chance of the hour containing the time", async () => {
    respond(answer());
    expect(await getWeatherNow(heidelberg, DAY, "11:30")).toEqual({
      temperatureC: 10.5,
      precipitationProbability: 44,
    });
  });

  it("gives Plan B weather at any time of day, also before 07:00 and after 22:00", async () => {
    respond(answer());
    expect(await getWeatherNow(heidelberg, DAY, "05:10")).toEqual({
      temperatureC: 7.5,
      precipitationProbability: 20,
    });
    expect(await getWeatherNow(heidelberg, DAY, "23:30")).toEqual({
      temperatureC: 16.5,
      precipitationProbability: 92,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("on a day with only night hours: Plan B at night has weather, the daily view says unavailable", async () => {
    const t = (h: string) => `${DAY}T${h}:00`;
    respond({
      hourly: {
        time: [t("01"), t("02"), t("23")],
        temperature_2m: [3, 4, 5],
        precipitation_probability: [10, 20, 30],
        weather_code: [0, 0, 0],
      },
    });
    expect(await getWeatherNow(heidelberg, DAY, "02:15")).toEqual({
      temperatureC: 4,
      precipitationProbability: 20,
    });
    expect(await getWeatherNow(heidelberg, DAY, "12:00")).toBeNull();
    await expect(getHourlyWeather(heidelberg, DAY)).rejects.toMatchObject({
      code: "weather_no_data",
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("still shows only 07:00–22:00 in the daily view, from the same cached day", async () => {
    respond(answer());
    await getWeatherNow(heidelberg, DAY, "05:10");
    const hours = await getHourlyWeather(heidelberg, DAY);
    expect(hours).toHaveLength(16);
    expect(hours[0].hour).toBe("07:00");
    expect(hours[15].hour).toBe("22:00");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("returns null, does not throw, and logs only a code when Open-Meteo fails", async () => {
    respond({}, 503);
    expect(await getWeatherNow(heidelberg, DAY, "11:30")).toBeNull();
    const errors = logged
      .map((l) => JSON.parse(l))
      .filter((e) => e.event === "weather.error");
    expect(errors).toHaveLength(1);
    expect(errors[0].errorCode).toBe("weather_http_503");
    expect(logged.join("\n")).not.toContain("49.4");
  });

  it("returns null for a time that is not a time", async () => {
    expect(await getWeatherNow(heidelberg, DAY, "soon")).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
