import type { Activity } from "@/shared/activity";

/**
 * The activity a Plan B is "instead of" when the traveller names none (REQ-2.1): today's next
 * activity with a time that is not before now. Same rule as the server's resolveAffectedActivity,
 * so what the pop-up shows as "Next up" is what the server would pick. Activities without a time
 * never count (they have no clock time to be "next").
 */
export function nextUpActivity(
  activities: Activity[],
  now: { day: string; time: string },
): Activity | undefined {
  return activities
    .filter(
      (activity) =>
        activity.day === now.day &&
        activity.time !== undefined &&
        activity.time >= now.time, // "HH:mm" compares correctly as text
    )
    .sort(
      (a, b) =>
        (a.time as string).localeCompare(b.time as string) ||
        a.name.localeCompare(b.name),
    )[0];
}
