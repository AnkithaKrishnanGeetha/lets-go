import "server-only";
import type { Activity } from "@/shared/activity";
import { dayNumber } from "@/shared/common";
import type { AlreadyPlanned, PlanBRequest } from "@/shared/planBApi";

/**
 * When the trip already has an activity at this place (same place ID), where it is (REQ-2.3,
 * "Already planned"). The option is NOT removed; the card only shows the note.
 * With several matches the next one from NOW on wins: a later day, or today at or after the
 * current time (an activity without a time counts as still to come today). Only when nothing is
 * still to come, the most recent earlier one is used. So at noon a 16:00 booking beats a 09:00
 * visit at the same place. Activities with no time sort after timed ones on the same day.
 */
export function findAlreadyPlanned(
  tripActivities: Activity[],
  placeId: string,
  now: PlanBRequest["now"],
): AlreadyPlanned | undefined {
  const matches = tripActivities.filter(
    (activity) => activity.place?.placeId === placeId,
  );
  if (matches.length === 0) return undefined;

  const todayNumber = dayNumber(now.day);
  const key = (activity: Activity) =>
    `${dayNumber(activity.day)}|${activity.time ?? "99:99"}`;
  const byTime = (a: Activity, b: Activity) => key(a).localeCompare(key(b));

  const stillToCome = (activity: Activity) =>
    dayNumber(activity.day) > todayNumber ||
    (dayNumber(activity.day) === todayNumber &&
      (activity.time === undefined || activity.time >= now.time)); // "HH:mm" compares as text
  const found =
    matches.filter(stillToCome).sort(byTime)[0] ??
    matches
      .filter((activity) => !stillToCome(activity))
      .sort(byTime)
      .at(-1);
  if (!found) return undefined;
  return {
    day: found.day,
    ...(found.time !== undefined && { time: found.time }),
  };
}
