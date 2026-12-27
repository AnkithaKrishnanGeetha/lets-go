import "server-only";
import { isDeepStrictEqual } from "node:util";
import type { Activity } from "@/shared/activity";
import type { Trip } from "@/shared/trip";

export const editLimitMessages = {
  tripEnded: "This trip has ended and can't be edited",
  startLocked: "The start date can't be changed once the trip has started",
  startBeforeToday: "The start date can't be before today",
  endBeforeToday: "The end date can't be before today",
  pastChanged: "Activities on past days can't be changed",
  pastDeleted: "Activities on past days can't be deleted",
  addedOnPastDay: "Activities can't be added to past days",
};

type Issue = { path: string; message: string };
export type EditLimitsResult = { ok: true } | { ok: false; issues: Issue[] };

/**
 * The past-days rule of Edit trip (REQ-1.6, decision log #45): past days stay exactly as they
 * were; today and later days can be edited. `today` is the device's date (YYYY-MM-DD, so dates
 * compare correctly as text). The edit screen already locks these fields; this is the server's
 * own check, so a request that skips the screen can't change the past either.
 *
 * Example, trip 13–17 June edited on 15 June: the start date and the activities on 13–14 June
 * must come back unchanged (same id, same content), nothing may be added on 13–14 June, and the
 * end can't be before 15 June. Destination, group and transport are free to change.
 *
 * Paths match the form's fields (activities by their index in the save), so the edit screen
 * shows each message at its field; a deleted past activity has no field and gets "activities".
 */
export function checkEditLimits(
  stored: Trip,
  incoming: Trip,
  today: string,
): EditLimitsResult {
  if (stored.endDate < today) {
    return {
      ok: false,
      issues: [{ path: "", message: editLimitMessages.tripEnded }],
    };
  }

  const issues: Issue[] = [];
  const started = stored.startDate < today;
  if (started && incoming.startDate !== stored.startDate) {
    issues.push({ path: "startDate", message: editLimitMessages.startLocked });
  } else if (!started && incoming.startDate < today) {
    issues.push({
      path: "startDate",
      message: editLimitMessages.startBeforeToday,
    });
  }
  if (incoming.endDate < today) {
    issues.push({ path: "endDate", message: editLimitMessages.endBeforeToday });
  }

  const storedPast = new Map(
    stored.activities
      .filter((activity) => activity.day < today && activity.id !== undefined)
      .map((activity) => [activity.id, activity]),
  );
  const returned = new Set<string>();

  incoming.activities.forEach((activity, index) => {
    const original =
      activity.id === undefined ? undefined : storedPast.get(activity.id);
    const path = `activities.${index}.day`;
    if (original) {
      returned.add(original.id as string);
      if (!sameContent(original, activity)) {
        issues.push({ path, message: editLimitMessages.pastChanged });
      }
    } else if (activity.day < today) {
      issues.push({ path, message: editLimitMessages.addedOnPastDay });
    }
  });

  if ([...storedPast.keys()].some((id) => !returned.has(id as string))) {
    issues.push({ path: "activities", message: editLimitMessages.pastDeleted });
  }

  return issues.length === 0 ? { ok: true } : { ok: false, issues };
}

/** Same day, time, name, place, type and Plan B mark (the id is compared by the caller). */
function sameContent(a: Activity, b: Activity): boolean {
  const content = (activity: Activity) => ({
    day: activity.day,
    time: activity.time,
    name: activity.name,
    place: activity.place,
    type: activity.type,
    isPlanB: activity.isPlanB,
  });
  return isDeepStrictEqual(content(a), content(b));
}
