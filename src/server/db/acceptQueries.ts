import "server-only";
import type { AcceptPlanBRequest } from "../../shared/planBApi";
import { and, eq } from "drizzle-orm";
import type { Activity } from "../../shared/activity";
import type { DisruptionType } from "../../shared/common";
import type { Option } from "../../shared/option";
import { getDb } from "./client";
import { rowToActivity } from "./rowToTrip";
import { activities, events, options, planBRequests, trips } from "./schema";

/** What accept needs to know about a saved request of the token's trip. */
export type RequestForAccept = {
  disruptionType: DisruptionType;
};

/** The request, only if it belongs to this trip (trip ownership). */
export async function findRequestForAccept(
  tripId: string,
  requestId: string,
): Promise<RequestForAccept | null> {
  const [row] = await getDb()
    .select({ disruptionType: planBRequests.disruptionType })
    .from(planBRequests)
    .where(
      and(eq(planBRequests.id, requestId), eq(planBRequests.tripId, tripId)),
    )
    .limit(1);
  return row ?? null;
}

/** True while the trip exists: tells "this trip no longer exists" from "that request is not yours". */
export async function tripExists(tripId: string): Promise<boolean> {
  const [row] = await getDb()
    .select({ id: trips.id })
    .from(trips)
    .where(eq(trips.id, tripId))
    .limit(1);
  return row !== undefined;
}

/** The saved option, only if it was shown for this request. Never taken from the caller. */
export async function findOptionOfRequest(
  requestId: string,
  optionId: string,
): Promise<Option | null> {
  const [row] = await getDb()
    .select({ option: options.option })
    .from(options)
    .where(and(eq(options.id, optionId), eq(options.requestId, requestId)))
    .limit(1);
  return row?.option ?? null;
}

/**
 * True when saving failed because the trip was deleted while the accept was running. A defensive
 * path: the row lock on the session's first request makes a trip delete wait for the accept, so
 * a stress test (12 rounds of accept against a trip delete) never reaches it.
 */
function isTripGone(error: unknown): boolean {
  const inner =
    typeof error === "object" && error !== null && "cause" in error
      ? (error as { cause: unknown }).cause
      : error;
  const { code, constraint_name } = (inner ?? {}) as {
    code?: string;
    constraint_name?: string;
  };
  return (
    code === "23503" && constraint_name === "activities_trip_id_trips_id_fk"
  );
}

export type AcceptCommit = {
  tripId: string;
  anonymousTripId: string;
  requestId: string;
  option: Option;
  /** The new activity, already built from the option (name, place, type, Plan B mark) and the caller's day and time. */
  activity: Activity;
  /** What the confirmation showed it would replace (null: "added to today's plan"). */
  affectedActivity: AcceptPlanBRequest["affectedActivity"];
};

export type AcceptCommitResult =
  /** The plan now holds this activity (changed, replaced or added). */
  | { kind: "accepted"; activity: Activity }
  /** This option was already the chosen one: nothing changed; the activity as it is saved now. */
  | { kind: "unchanged"; activity: Activity }
  /** The replacement is no longer the one the confirmation showed (an edit changed the plan). */
  | { kind: "plan_changed" }
  /** The day is no longer a trip day: an edit moved the dates while this accept waited. */
  | { kind: "outside_trip_dates" }
  | { kind: "gone" };

// A refresh chain is at most 4 requests long (the first and 3 refreshes, REQ-2.5).
const MAX_CHAIN = 4;

/**
 * Accepts the option in ONE transaction (REQ-2.6). The Plan B session is the refresh chain, and its
 * state sits on the chain's first request, which is locked here so that two choices at the same
 * moment run one after the other. Then:
 * - the same option again: nothing changes, the saved activity is returned;
 * - otherwise the activity of the session's earlier choice is changed BY ID (or, for the first
 *   choice, the affected activity of the session's first request; or a new row is added when there is none);
 * - the chosen option and activity are remembered on the first request, and the anonymous event is
 *   written.
 */
export async function commitAccept(
  commit: AcceptCommit,
): Promise<AcceptCommitResult> {
  const { activity, option } = commit;
  try {
    return await getDb().transaction(async (tx) => {
      // Lock order (same as an edit, editTripByOwnerTokenHash): the trip row first, then the rest.
      // Without it an edit deleting this activity and this accept wait for each other: the edit
      // holds the activity and needs the session row (its link is emptied), the accept the reverse
      // (deadlock, C4 review). "No key update" lets new rows that point at the trip go on.
      const [tripRow] = await tx
        .select({ startDate: trips.startDate, endDate: trips.endDate })
        .from(trips)
        .where(eq(trips.id, commit.tripId))
        .for("no key update");
      if (!tripRow) return { kind: "gone" as const };
      // The dates as they are NOW, under the lock: an edit that waited ahead of this accept may
      // have moved them, so the day checked before (acceptPlanB) may no longer be a trip day.
      // Writing anyway would leave an activity outside the trip, and the trip unreadable.
      // (YYYY-MM-DD, so comparing as text is correct.)
      if (activity.day < tripRow.startDate || activity.day > tripRow.endDate) {
        return { kind: "outside_trip_dates" as const };
      }

      // Walk back to the first request of the chain (this trip's requests only).
      const [self] = await tx
        .select({
          refreshOfRequestId: planBRequests.refreshOfRequestId,
          affectedActivityId: planBRequests.affectedActivityId,
        })
        .from(planBRequests)
        .where(
          and(
            eq(planBRequests.id, commit.requestId),
            eq(planBRequests.tripId, commit.tripId),
          ),
        )
        .limit(1);
      if (!self) return { kind: "gone" as const };
      let rootId = commit.requestId;
      let parentId = self.refreshOfRequestId;
      for (let step = 1; parentId !== null && step < MAX_CHAIN; step += 1) {
        const [parent] = await tx
          .select({
            id: planBRequests.id,
            refreshOfRequestId: planBRequests.refreshOfRequestId,
          })
          .from(planBRequests)
          .where(
            and(
              eq(planBRequests.id, parentId),
              eq(planBRequests.tripId, commit.tripId),
            ),
          )
          .limit(1);
        if (!parent) break;
        rootId = parent.id;
        parentId = parent.refreshOfRequestId;
      }

      // Lock the session's state row. A deleted trip took it along.
      const [root] = await tx
        .select({
          acceptedOptionId: planBRequests.acceptedOptionId,
          acceptedActivityId: planBRequests.acceptedActivityId,
          affectedActivityId: planBRequests.affectedActivityId,
        })
        .from(planBRequests)
        .where(eq(planBRequests.id, rootId))
        .for("update");
      if (!root) return { kind: "gone" as const };

      if (root.acceptedOptionId === option.id && root.acceptedActivityId) {
        const [saved] = await tx
          .select()
          .from(activities)
          .where(
            and(
              eq(activities.id, root.acceptedActivityId),
              eq(activities.tripId, commit.tripId),
            ),
          )
          .limit(1);
        // "Already done" only while the row still holds this choice: an outdated edit may have
        // turned it back into something else (B-44). Then the check below refuses it, because the
        // confirmation named the choice, not what the row is now.
        const stillChosen =
          saved?.isPlanB &&
          saved.placeId === option.placeId &&
          saved.day === activity.day;
        if (saved && stillChosen)
          return { kind: "unchanged" as const, activity: rowToActivity(saved) };
      }

      const values = {
        day: activity.day,
        time: activity.time ?? null,
        name: activity.name,
        placeName: activity.place?.name ?? null,
        placeId: activity.place?.placeId ?? null,
        placeLat: activity.place?.location.lat ?? null,
        placeLng: activity.place?.location.lng ?? null,
        type: activity.type,
        isPlanB: true,
      };
      // What the choice replaces: after a choice in this session, that Plan B activity (so changing
      // the choice updates the same row); before, the activity of the TAPPED card's own search, the
      // one its set showed ("Instead of: …"). It must still be the one the confirmation showed, and
      // still on today's plan (REQ-2.1): an edit may have moved, deleted or replaced it meanwhile,
      // or the pop-up was left open overnight. Then nothing is saved (REQ-2.6, decision #46).
      const targetId = root.acceptedActivityId ?? self.affectedActivityId;
      const shown = commit.affectedActivity;
      if ((targetId ?? null) !== (shown?.id ?? null)) {
        return { kind: "plan_changed" as const };
      }
      if (targetId && shown) {
        // Edits keep ids (decision #45), so the id alone can't tell "the Castle" from "the Castle
        // turned into Dinner": the row must still be what the confirmation named, on today.
        const [current] = await tx
          .select()
          .from(activities)
          .where(
            and(
              eq(activities.id, targetId),
              eq(activities.tripId, commit.tripId),
            ),
          )
          .limit(1);
        const stillShown =
          current !== undefined &&
          current.day === activity.day &&
          current.day === shown.day &&
          (current.time ?? undefined) === shown.time &&
          current.name === shown.name &&
          // The venue counts too: a place-only edit is a different plan (C4b review).
          (current.placeId ?? undefined) === shown.place?.placeId;
        if (!stillShown) return { kind: "plan_changed" as const };
      }
      const [changed] = targetId
        ? await tx
            .update(activities)
            .set(values)
            .where(
              and(
                eq(activities.id, targetId),
                eq(activities.tripId, commit.tripId),
              ),
            )
            .returning({ id: activities.id })
        : [];
      const [row] = changed
        ? [changed]
        : await tx
            .insert(activities)
            .values({ ...values, tripId: commit.tripId })
            .returning({ id: activities.id });

      await tx
        .update(planBRequests)
        .set({ acceptedOptionId: option.id, acceptedActivityId: row.id })
        .where(eq(planBRequests.id, rootId));
      await tx.insert(events).values({
        type: "plan_b_accepted",
        anonymousTripId: commit.anonymousTripId,
        requestId: commit.requestId,
        optionId: option.id,
      });
      // With the row's ID, exactly as a repeat tap reads it back (rowToActivity), so both answers match.
      return {
        kind: "accepted" as const,
        activity: { ...activity, id: row.id },
      };
    });
  } catch (error) {
    if (isTripGone(error)) return { kind: "gone" };
    throw error;
  }
}
