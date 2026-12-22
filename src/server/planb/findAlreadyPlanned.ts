import "server-only";
import type { Activity } from "@/shared/activity";
import { dayNumber } from "@/shared/common";
import type { AlreadyPlanned } from "@/shared/planBApi";

/**
 * When the trip already has an activity at this place (same place ID), where it is (REQ-2.3,
 * "Already planned"). The option is NOT removed; the card only shows the note.
 * With several matches the nearest one from today on wins, otherwise the most recent past one.
 * Activities with no time sort after timed ones on the same day.
 */
export function findAlreadyPlanned(
  tripActivities: Activity[],
  placeId: string,
  today: string,
): AlreadyPlanned | undefined {
  const matches = tripActivities.filter(
    (activity) => activity.place?.placeId === placeId,
  );
  if (matches.length === 0) return undefined;

  const todayNumber = dayNumber(today);
  const key = (activity: Activity) =>
    `${dayNumber(activity.day)}|${activity.time ?? "99:99"}`;
  const byTime = (a: Activity, b: Activity) => key(a).localeCompare(key(b));

  const fromToday = matches
    .filter((activity) => dayNumber(activity.day) >= todayNumber)
    .sort(byTime);
  const found =
    fromToday[0] ??
    matches
      .filter((activity) => dayNumber(activity.day) < todayNumber)
      .sort(byTime)
      .at(-1);
  if (!found) return undefined;
  return {
    day: found.day,
    ...(found.time !== undefined && { time: found.time }),
  };
}
