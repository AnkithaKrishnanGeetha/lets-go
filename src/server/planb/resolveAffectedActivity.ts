import "server-only";
import type { Activity } from "@/shared/activity";
import type { PlanBRequest } from "@/shared/planBApi";

/**
 * The activity a Plan B is "instead of" (REQ-2.1): the one the caller names, which must be an
 * activity of the trip on today's date, or else the next upcoming activity today.
 * "Upcoming" means a time that is not before now; activities without a time never count
 * (they come last in the day and have no clock time to be "next").
 * Returns `{ ok: false }` when the caller names an activity the trip does not have today.
 */
export function resolveAffectedActivity(
  tripActivities: Activity[],
  now: PlanBRequest["now"],
  requested: PlanBRequest["affectedActivity"],
): { ok: true; activity: Activity | undefined } | { ok: false } {
  const today = tripActivities.filter((activity) => activity.day === now.day);

  if (requested?.id) {
    // By its id: exactly the activity the caller named, also among same-named ones (B-31).
    const byId = today.find((activity) => activity.id === requested.id);
    return byId ? { ok: true, activity: byId } : { ok: false };
  }
  if (requested) {
    const match = today.find(
      (activity) =>
        activity.day === requested.day &&
        activity.time === requested.time &&
        activity.name === requested.name,
    );
    return match ? { ok: true, activity: match } : { ok: false };
  }

  const next = today
    .filter(
      (activity) => activity.time !== undefined && activity.time >= now.time, // "HH:mm" compares correctly as text
    )
    .sort(
      (a, b) =>
        (a.time as string).localeCompare(b.time as string) ||
        a.name.localeCompare(b.name),
    )[0];
  return { ok: true, activity: next };
}
