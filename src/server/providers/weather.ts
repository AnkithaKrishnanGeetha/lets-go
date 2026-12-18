import "server-only";
import { z } from "zod";
import { log } from "@/server/logging/log";
import { traced } from "@/server/logging/traced";
import {
  isoDateSchema,
  latLngSchema,
  localTimeSchema,
  type LatLng,
} from "@/shared/common";
import type { Option } from "@/shared/option";
import type { HourlyWeather } from "@/shared/weather";
import { fetchWithTimeout } from "./fetchWithTimeout";
import { ProviderError } from "./providerError";
import { conditionFromWmo } from "./weatherCondition";

const URL = "https://api.open-meteo.com/v1/forecast";
// Only the three values we show (build rules §9.2).
const HOURLY_FIELDS = "temperature_2m,precipitation_probability,weather_code";
const TIMEOUT_MS = 8000;
// Plan B only waits this long for weather: a nice-to-have must not hold up the options (60 s goal).
export const PLAN_B_WEATHER_TIMEOUT_MS = 3000;
const CACHE_MS = 30 * 60 * 1000; // build rules §9.3
const MAX_CACHE_ENTRIES = 200;
const FIRST_HOUR = 7;
const LAST_HOUR = 22;

// Open-Meteo's data is untrusted: every value is bounded; null = no value for that hour.
const hourlyAnswerSchema = z
  .object({
    hourly: z.object({
      time: z.array(z.string().max(32)).max(48),
      temperature_2m: z.array(z.number().min(-90).max(60).nullable()).max(48),
      precipitation_probability: z
        .array(z.number().min(0).max(100).nullable())
        .max(48),
      weather_code: z.array(z.number().int().min(0).max(99).nullable()).max(48),
    }),
  })
  .refine(
    ({ hourly }) =>
      hourly.temperature_2m.length === hourly.time.length &&
      hourly.precipitation_probability.length === hourly.time.length &&
      hourly.weather_code.length === hourly.time.length,
  );

type CacheEntry = { at: number; hours: HourlyWeather[] };
const cache = new Map<string, CacheEntry>();

function storeInCache(key: string, hours: HourlyWeather[]) {
  const now = Date.now();
  for (const [oldKey, entry] of cache) {
    if (now - entry.at >= CACHE_MS) cache.delete(oldKey);
  }
  while (cache.size >= MAX_CACHE_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (oldest === undefined) break;
    cache.delete(oldest);
  }
  cache.set(key, { at: now, hours });
}

/** Callers get their own copy, so changing it can never change what is cached. */
function copyOf(hours: HourlyWeather[]): HourlyWeather[] {
  return hours.map((h) => ({ ...h }));
}

/** For tests. */
export function clearWeatherCache() {
  cache.clear();
}

/** Only about 1 km precision leaves the app: enough for a city forecast, and it makes cache hits likely. */
function roundCoordinate(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  return (Object.is(rounded, -0) ? 0 : rounded).toFixed(2);
}

function mapHours(
  answer: z.infer<typeof hourlyAnswerSchema>["hourly"],
  day: string,
): HourlyWeather[] {
  const byHour = new Map<string, HourlyWeather>();
  answer.time.forEach((stamp, i) => {
    const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}):00$/.exec(stamp);
    if (!match || match[1] !== day) return;
    const temperatureC = answer.temperature_2m[i];
    const precipitationProbability = answer.precipitation_probability[i];
    const code = answer.weather_code[i];
    // An hour with a missing value is skipped; the others stay.
    if (
      temperatureC === null ||
      precipitationProbability === null ||
      code === null
    )
      return;
    const hourText = `${match[2]}:00`;
    // One entry per hour (the first one wins), in time order, whatever order Open-Meteo sends.
    if (byHour.has(hourText)) return;
    byHour.set(hourText, {
      hour: hourText,
      temperatureC,
      precipitationProbability,
      condition: conditionFromWmo(code),
    });
  });
  return [...byHour.values()].sort((a, b) => a.hour.localeCompare(b.hour));
}

/** The whole day (all 24 hours, local time), kept in the cache. Throws ProviderError if Open-Meteo fails. */
const getDayWeather = traced(
  "providers/weather.ts",
  "getDayWeather",
  async (
    location: LatLng,
    day: string,
    timeoutMs: number = TIMEOUT_MS,
  ): Promise<HourlyWeather[]> => {
    if (!isoDateSchema.safeParse(day).success) {
      throw new ProviderError("weather_bad_request", "Not a real date");
    }
    // Nothing that is not a real place (NaN, Infinity, out of range) is sent to Open-Meteo.
    if (!latLngSchema.safeParse(location).success) {
      throw new ProviderError("weather_bad_request", "Not a real location");
    }
    const lat = roundCoordinate(location.lat);
    const lng = roundCoordinate(location.lng);
    const key = `${lat},${lng},${day}`;
    const cached = cache.get(key);
    if (cached && Date.now() - cached.at < CACHE_MS) {
      log("info", "weather.fetch", {
        provider: "open_meteo",
        operation: "weather.fetch",
        cacheHit: true,
        count: cached.hours.length,
      });
      return copyOf(cached.hours);
    }

    const params = new URLSearchParams({
      latitude: lat,
      longitude: lng,
      hourly: HOURLY_FIELDS,
      timezone: "auto",
      start_date: day,
      end_date: day,
    });
    const started = Date.now();
    const response = await fetchWithTimeout(
      `${URL}?${params.toString()}`,
      { method: "GET" },
      timeoutMs,
      "weather_timeout",
    );
    log(response.ok ? "info" : "warn", "weather.fetch", {
      provider: "open_meteo",
      operation: "weather.fetch",
      status: response.status,
      ok: response.ok,
      cacheHit: false,
      durationMs: Date.now() - started,
    });
    if (!response.ok) {
      throw new ProviderError(
        `weather_http_${response.status}`,
        `Open-Meteo answered with status ${response.status}`,
      );
    }
    let body: unknown;
    try {
      body = await response.json();
    } catch (error) {
      const name = (error as { name?: unknown } | null)?.name;
      throw new ProviderError(
        name === "TimeoutError" || name === "AbortError"
          ? "weather_timeout"
          : "weather_bad_response",
        "Open-Meteo returned no usable answer",
      );
    }
    const parsed = hourlyAnswerSchema.safeParse(body);
    if (!parsed.success) {
      throw new ProviderError(
        "weather_bad_response",
        "Open-Meteo returned an unexpected answer",
      );
    }
    const hours = mapHours(parsed.data.hourly, day);
    // An answer with no usable hours is "unavailable", and is not kept for 30 minutes.
    if (hours.length === 0) {
      throw new ProviderError(
        "weather_no_data",
        "Open-Meteo has no forecast for this day",
      );
    }
    storeInCache(key, hours);
    return copyOf(hours);
  },
);

/** Hourly forecast for the daily view: 07:00–22:00 local time (REQ-3.2). Throws ProviderError if Open-Meteo fails. */
export const getHourlyWeather = traced(
  "providers/weather.ts",
  "getHourlyWeather",
  async (
    location: LatLng,
    day: string,
    timeoutMs: number = TIMEOUT_MS,
  ): Promise<HourlyWeather[]> => {
    const wholeDay = await getDayWeather(location, day, timeoutMs);
    const shown = wholeDay.filter((h) => {
      const hour = Number(h.hour.slice(0, 2));
      return hour >= FIRST_HOUR && hour <= LAST_HOUR;
    });
    if (shown.length === 0) {
      throw new ProviderError(
        "weather_no_data",
        "Open-Meteo has no forecast for this day",
      );
    }
    return shown;
  },
);

/**
 * The weather for one moment, for a Plan B option card. `null` means "Weather unavailable":
 * any failure, or a time with no forecast, never breaks Plan B (REQ-3.2).
 * Plan B can run at any time of day, so this reads the whole day, not only 07:00–22:00.
 */
export async function getWeatherNow(
  location: LatLng,
  day: string,
  time: string,
): Promise<Option["weather"]> {
  try {
    if (!localTimeSchema.safeParse(time).success) return null;
    const hours = await getDayWeather(location, day, PLAN_B_WEATHER_TIMEOUT_MS);
    const entry = hours.find((h) => h.hour === `${time.slice(0, 2)}:00`);
    if (!entry) return null;
    return {
      temperatureC: entry.temperatureC,
      precipitationProbability: entry.precipitationProbability,
    };
  } catch (error) {
    const code = (error as { code?: unknown } | null)?.code;
    log("warn", "weather.error", {
      provider: "open_meteo",
      operation: "weather.now",
      errorCode: typeof code === "string" ? code : "unknown_error",
    });
    return null;
  }
}
