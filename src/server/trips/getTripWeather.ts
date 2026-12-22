import "server-only";
import { getHourlyWeather } from "@/server/providers/weather";
import { isRainLikely } from "@/server/providers/rainLikely";
import { log } from "@/server/logging/log";
import { errorCodeOf, traced } from "@/server/logging/traced";
import { dayNumber } from "@/shared/common";
import type { HourlyWeather } from "@/shared/weather";
import type { GetWeatherResponse } from "@/shared/weatherApi";
import { getTripByOwnerToken } from "./getTripByOwnerToken";

/** A forecast is shown for today and the next 7 days (REQ-3.2). */
export const FORECAST_DAYS_AHEAD = 7;
// The daily view must not hang during an outage: after this long it shows "Weather unavailable".
export const DAILY_WEATHER_TIMEOUT_MS = 4000;

/**
 * Today's date for the window check. MVP destinations are all in Germany, so this is Berlin's
 * date. The daily view decides with the device's date first; this is only the safety net.
 */
function todayInGermany(now: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

const noForecast = (status: GetWeatherResponse["status"]) => ({
  status,
  hourly: [],
  rainLikely: [],
});

/**
 * The hourly forecast and the "Rain likely" flags for one day of a trip (REQ-3.2).
 * Owner token only for now: a share token finds no trip and gives null. The share link needs
 * its own read-only lookup, built with the share task (follow-up F19).
 * Returns null when there is no such trip, or the date is not a day of the trip (the route
 * answers "not found"). A weather failure is not an error: it gives status "unavailable", so the
 * daily view still works.
 */
export const getTripWeather = traced(
  "trips/getTripWeather.ts",
  "getTripWeather",
  async (
    ownerToken: string,
    date: string,
    now: Date = new Date(),
  ): Promise<GetWeatherResponse | null> => {
    const found = await getTripByOwnerToken(ownerToken);
    if (!found) return null;
    const { trip } = found;
    // Day numbers, not string order: the comparison never depends on the text format.
    const day = dayNumber(date);
    if (day < dayNumber(trip.startDate) || day > dayNumber(trip.endDate)) {
      return null;
    }

    const daysAhead = day - dayNumber(todayInGermany(now));
    if (daysAhead < 0) return noForecast("past");
    if (daysAhead > FORECAST_DAYS_AHEAD) return noForecast("too_far");

    let hourly: HourlyWeather[];
    try {
      hourly = await getHourlyWeather(
        trip.destination.location,
        date,
        DAILY_WEATHER_TIMEOUT_MS,
      );
    } catch (error) {
      // Weather is a nice-to-have: log the short code only and carry on without it.
      log("warn", "weather.error", {
        provider: "open_meteo",
        operation: "trip.weather",
        errorCode: errorCodeOf(error),
      });
      return noForecast("unavailable");
    }

    // Outside the try on purpose: a bug here is a real error (500), not "Weather unavailable".
    const rainLikely = trip.activities
      .filter((a) => a.day === date && a.time !== undefined)
      .filter((a) => isRainLikely(a.type, hourly, a.time as string))
      .map((a) => ({ name: a.name, time: a.time as string }));
    return { status: "available", hourly, rainLikely };
  },
);
