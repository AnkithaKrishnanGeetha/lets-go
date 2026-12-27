import type { Activity } from "@/shared/activity";

/**
 * "Try again" after the plan changed (C4): the activity the Plan B session was about, found again
 * in the reloaded plan by its id. Its fresh copy when it is still there (perhaps with a new time
 * or name); null when it was deleted or has no id, so the request then names no activity and the
 * server takes the next upcoming one, as for any first request (REQ-2.1).
 */
export function reloadedAffected(
  stale: Activity | null,
  fresh: Activity[],
): Activity | null {
  if (!stale?.id) return null;
  return fresh.find((activity) => activity.id === stale.id) ?? null;
}
