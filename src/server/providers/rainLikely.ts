import "server-only";
import type { ActivityType } from "@/shared/common";
import type { HourlyWeather } from "@/shared/weather";

/** From this rain chance (in %) an outdoor activity is flagged "Rain likely" (REQ-3.2). */
export const RAIN_LIKELY_FROM_PERCENT = 50;

/**
 * "Rain likely" for one activity (REQ-3.2): only `outdoor` activities, and only when the hour
 * the activity starts in has a rain chance of 50% or more. No weather or no matching hour: false.
 */
export function isRainLikely(
  activityType: ActivityType,
  hourly: HourlyWeather[] | null,
  startTime: string,
): boolean {
  if (activityType !== "outdoor" || !hourly) return false;
  const hour = `${startTime.slice(0, 2)}:00`;
  const entry = hourly.find((h) => h.hour === hour);
  return (
    entry !== undefined &&
    entry.precipitationProbability >= RAIN_LIKELY_FROM_PERCENT
  );
}
