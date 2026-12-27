import "server-only";
import type { Activity } from "@/shared/activity";

export type ActivityChanges = {
  /** Rows to change in place: they keep their id, so Plan B requests keep pointing at them. */
  update: { id: string; activity: Activity }[];
  /** New rows (the database makes their ids). */
  insert: Activity[];
  /** Stored rows the save no longer contains. */
  deleteIds: string[];
};

/**
 * What an edit does to each activity (REQ-1.6, decision log #45: update by ID, never delete all
 * and re-insert):
 * - sent with one of this trip's ids → update that row;
 * - sent without an id → insert;
 * - sent with an id this trip doesn't have → insert as a new row. That happens when the activity
 *   was deleted on another device meanwhile ("the last save wins"), and it means an id from
 *   ANOTHER trip can never touch that trip's row;
 * - a stored id the save doesn't contain → delete. Plan B links to it become empty (the foreign
 *   keys say "set null"), and a later Plan B choice then adds its place instead.
 * `storedIds` are the ids of the trip's activities as they are in the database now.
 */
export function planActivityChanges(
  storedIds: string[],
  incoming: Activity[],
): ActivityChanges {
  const stored = new Set(storedIds);
  const changes: ActivityChanges = { update: [], insert: [], deleteIds: [] };
  const kept = new Set<string>();

  for (const activity of incoming) {
    if (activity.id !== undefined && stored.has(activity.id)) {
      changes.update.push({ id: activity.id, activity });
      kept.add(activity.id);
    } else {
      changes.insert.push(activity);
    }
  }
  changes.deleteIds = storedIds.filter((id) => !kept.has(id));
  return changes;
}
