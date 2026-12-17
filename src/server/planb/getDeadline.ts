import "server-only";
import type { Activity } from "@/shared/activity";
import type { Situation } from "@/shared/situation";

const LATEST_ARRIVAL = "22:00";

function isSameActivity(a: Activity, b: Activity): boolean {
  return a.day === b.day && a.time === b.time && a.name === b.name;
}

/**
 * The time an option must be reached before (REQ-2.4, time window): the next
 * later activity today after the affected one (the affected one is being replaced),
 * or 22:00 when there is none.
 * - Activities without a time don't limit it.
 * - Only the affected activity itself is skipped; another activity at the same time still counts.
 * - Activities that have already started (not later than now) are ignored, so the
 *   deadline is never in the past.
 */
export function getDeadline(situation: Situation): string {
  const { affectedActivity, dayActivities, now } = situation;
  const laterTimes = dayActivities
    .filter((activity) => activity.day === now.day)
    .filter(
      (activity) =>
        !affectedActivity || !isSameActivity(activity, affectedActivity),
    )
    .flatMap((activity) => (activity.time ? [activity.time] : []))
    .filter((time) => time > now.time) // "HH:mm" strings compare correctly as text
    .filter((time) => !affectedActivity?.time || time >= affectedActivity.time)
    .sort();
  return laterTimes[0] ?? LATEST_ARRIVAL;
}
