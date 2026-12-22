// Pure helpers for the daily view (REQ-3.1, REQ-3.2), kept free of React so they can be tested
// alone. "Today" and "now" are the DEVICE's date and time (limitation: follow-up F20).

import { dayNumber } from "@/shared/common";
import type { Activity } from "@/shared/activity";
import type { Trip } from "@/shared/trip";
import type { GetWeatherResponse } from "@/shared/weatherApi";
import { daysOfTrip } from "@/lib/tripOverview";

/** The server gives a forecast from today up to this many days ahead (10a). */
export const FORECAST_DAYS_AHEAD = 7;

/** The date if it is a real day of the trip, otherwise null (the page then says "not found"). */
export function dayInTrip(trip: Trip, date: string): string | null {
  return daysOfTrip(trip.startDate, trip.endDate).includes(date) ? date : null;
}

/** The days before and after `date` within the trip; null at the first or last day. */
export function neighbours(
  trip: Trip,
  date: string,
): { previous: string | null; next: string | null } {
  const days = daysOfTrip(trip.startDate, trip.endDate);
  const index = days.indexOf(date);
  if (index === -1) return { previous: null, next: null };
  return {
    previous: index > 0 ? days[index - 1] : null,
    next: index < days.length - 1 ? days[index + 1] : null,
  };
}

export type WeatherWindow = "past" | "load" | "too_far";

/** Should the page ask for a forecast? past = never, too_far = "closer to the date". */
export function weatherWindow(date: string, today: string): WeatherWindow {
  const daysAhead = dayNumber(date) - dayNumber(today);
  if (daysAhead < 0) return "past";
  if (daysAhead > FORECAST_DAYS_AHEAD) return "too_far";
  return "load";
}

/** The place line is shown only when the place name adds something: not when it repeats the activity name. */
export function showPlaceName(activity: Activity): boolean {
  if (!activity.place) return false;
  return (
    activity.place.name.trim().toLowerCase() !==
    activity.name.trim().toLowerCase()
  );
}

/**
 * The server flags an activity by name + time (activities have no ID). Only outdoor activities
 * are ever flagged (REQ-3.2), so an indoor activity with the same name and time is not.
 */
export function isRainLikely(
  activity: Activity,
  weather: GetWeatherResponse | null,
): boolean {
  if (!weather || !activity.time || activity.type !== "outdoor") return false;
  return weather.rainLikely.some(
    (flagged) =>
      flagged.name === activity.name && flagged.time === activity.time,
  );
}

/**
 * Where the "Now" marker goes in the ordered activities: the index of the first timed activity
 * after `now` ("HH:MM"); after the last timed one when none is later. An activity at exactly
 * `now` counts as already started. Activities without a time stay after the marker.
 */
export function nowMarkerIndex(ordered: Activity[], now: string): number {
  const firstLater = ordered.findIndex(
    (activity) => activity.time !== undefined && activity.time > now,
  );
  if (firstLater !== -1) return firstLater;
  const firstUntimed = ordered.findIndex(
    (activity) => activity.time === undefined,
  );
  return firstUntimed === -1 ? ordered.length : firstUntimed;
}

/** Device time as "HH:MM". */
export function timeNow(now: Date = new Date()): string {
  const hours = String(now.getHours()).padStart(2, "0");
  const minutes = String(now.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}
