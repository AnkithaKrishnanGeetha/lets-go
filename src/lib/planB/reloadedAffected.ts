import type { Activity } from "@/shared/activity";

/**
 * After the plan changed (C4): the activity the Plan B session was about, found again in the
 * reloaded plan by its id. Its fresh copy only when it is still on TODAY's plan (perhaps with a
 * new time or name), because Plan B only replaces today's activities (REQ-2.1). Null when it was
 * deleted, moved to another day or has no id: the request then names no activity and the server
 * takes the next upcoming one, as for any first request.
 */
export function reloadedAffected(
  stale: Activity | null,
  fresh: Activity[],
  today: string,
): Activity | null {
  if (!stale?.id) return null;
  const found = fresh.find((activity) => activity.id === stale.id);
  return found && found.day === today ? found : null;
}
