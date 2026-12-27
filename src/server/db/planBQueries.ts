import "server-only";
import { and, asc, eq, inArray } from "drizzle-orm";
import type { Activity } from "../../shared/activity";
import type { DisruptionType } from "../../shared/common";
import type { Option } from "../../shared/option";
import { getDb } from "./client";
import { activities, events, options, planBRequests, trips } from "./schema";

// A refresh chain is at most 3 refreshes long (REQ-2.5); the loop below can never run longer.
const MAX_CHAIN = 4;

export type NewPlanBRequest = {
  tripId: string;
  anonymousTripId: string;
  refreshOfRequestId: string | null;
  refreshCount: number;
  disruptionType: DisruptionType;
  /** The activity being replaced, or null. The caller's location and text are never stored. */
  affectedActivity: Activity | null;
  /** The row of that activity, so accept can update exactly that row. */
  affectedActivityId: string | null;
  options: Option[];
};

/**
 * Saves a Plan B request, the options shown and the anonymous event in ONE transaction:
 * either all of it or none. The event holds no trip content (CLAUDE.md §7.7).
 * Saves nothing when, meanwhile, the trip was deleted ("trip_gone") or an edit (C4) removed the
 * affected activity while the providers were searching ("activity_gone").
 */
export async function insertPlanBRequest(
  request: NewPlanBRequest,
): Promise<
  | { kind: "saved"; id: string }
  | { kind: "trip_gone" }
  | { kind: "activity_gone" }
> {
  return getDb().transaction(async (tx) => {
    // Deleting a trip deletes its activities too: ask for the trip first, so that case keeps
    // its own answer ("This trip no longer exists").
    const [tripRow] = await tx
      .select({ id: trips.id })
      .from(trips)
      .where(eq(trips.id, request.tripId))
      .for("key share");
    if (!tripRow) return { kind: "trip_gone" as const };
    if (request.affectedActivityId !== null && request.affectedActivity) {
      // "Key share" holds the row until this transaction ends, so an edit can't delete it in
      // between (it waits, then empties the new request's link as for any deleted activity).
      const [still] = await tx
        .select({ id: activities.id })
        .from(activities)
        .where(
          and(
            eq(activities.id, request.affectedActivityId),
            eq(activities.tripId, request.tripId),
            // Still on the same day: an edit that moved it to another day changed the plan too.
            eq(activities.day, request.affectedActivity.day),
          ),
        )
        .for("key share");
      if (!still) return { kind: "activity_gone" as const };
    }
    const [saved] = await tx
      .insert(planBRequests)
      .values({
        tripId: request.tripId,
        refreshOfRequestId: request.refreshOfRequestId,
        refreshCount: request.refreshCount,
        disruptionType: request.disruptionType,
        affectedActivity: request.affectedActivity,
        affectedActivityId: request.affectedActivityId,
      })
      .returning({ id: planBRequests.id });
    if (request.options.length > 0) {
      await tx.insert(options).values(
        request.options.map((option, position) => ({
          id: option.id,
          position,
          requestId: saved.id,
          placeId: option.placeId,
          category: option.category,
          option,
        })),
      );
    }
    await tx.insert(events).values({
      type:
        request.refreshOfRequestId === null
          ? "plan_b_requested"
          : "plan_b_refreshed",
      anonymousTripId: request.anonymousTripId,
      requestId: saved.id,
      optionIds: request.options.map((option) => option.id),
    });
    return { kind: "saved" as const, id: saved.id };
  });
}

export type RefreshSource = {
  /** How many refreshes the earlier request already was (0 = a first request). */
  refreshCount: number;
  /** The place IDs of every option shown in this Plan B session so far. */
  shownPlaceIds: string[];
  /**
   * The row the session's last choice created or replaced (REQ-2.6), or null when nothing was
   * chosen yet (or that row was deleted). After a choice that row has another name and time, so a
   * refresh must read it by ID; before a choice a refresh works as a first request does.
   */
  chosenActivityId: string | null;
  /** The refresh that already exists for this request, if any: only the newest request of a session can be refreshed. */
  refreshedBy: StoredRefresh | null;
};

/** A saved request that refreshed another one. */
export type StoredRefresh = {
  id: string;
  refreshCount: number;
  disruptionType: DisruptionType;
  /** The row its options would replace (null: none, or it was deleted since). */
  affectedActivityId: string | null;
};

/** The refresh of a request, or null when it was not refreshed (or the request is not this trip's). */
export async function findRefreshChild(
  tripId: string,
  parentRequestId: string,
): Promise<StoredRefresh | null> {
  const [child] = await getDb()
    .select({
      id: planBRequests.id,
      refreshCount: planBRequests.refreshCount,
      disruptionType: planBRequests.disruptionType,
      affectedActivityId: planBRequests.affectedActivityId,
    })
    .from(planBRequests)
    .where(
      and(
        eq(planBRequests.refreshOfRequestId, parentRequestId),
        eq(planBRequests.tripId, tripId),
      ),
    )
    .limit(1);
  return child ?? null;
}

/** The options saved for a request, in the order they were shown. */
export async function findStoredOptions(requestId: string): Promise<Option[]> {
  const rows = await getDb()
    .select({ option: options.option })
    .from(options)
    .where(eq(options.requestId, requestId))
    .orderBy(asc(options.position));
  return rows.map((row) => row.option);
}

/** The Postgres error inside a Drizzle error (Drizzle wraps the driver's error in `cause`). */
function postgresErrorOf(error: unknown): {
  code?: string;
  constraint_name?: string;
} {
  const inner =
    typeof error === "object" && error !== null && "cause" in error
      ? (error as { cause: unknown }).cause
      : error;
  return (inner ?? {}) as { code?: string; constraint_name?: string };
}

/** True when saving failed because the trip was deleted while the request was running. */
export function isTripGone(error: unknown): boolean {
  const { code, constraint_name } = postgresErrorOf(error);
  return (
    code === "23503" &&
    constraint_name === "plan_b_requests_trip_id_trips_id_fk"
  );
}

/** True when a database error is the unique-index refusal of a second refresh of one request. */
export function isDuplicateRefresh(error: unknown): boolean {
  const { code, constraint_name } = postgresErrorOf(error);
  return (
    code === "23505" &&
    constraint_name === "plan_b_requests_refresh_of_request_id_unique"
  );
}

/**
 * What a "Show other options" request needs from the request it refreshes: its refresh count and
 * every place shown in the session (this request and the ones it refreshed, walking back).
 * Returns null when the request does not exist or belongs to another trip.
 */
export async function findRefreshSource(
  tripId: string,
  requestId: string,
): Promise<RefreshSource | null> {
  const chain: {
    id: string;
    refreshCount: number;
    acceptedActivityId: string | null;
  }[] = [];
  let nextId: string | null = requestId;
  while (nextId !== null && chain.length < MAX_CHAIN) {
    const [row] = await getDb()
      .select({
        id: planBRequests.id,
        refreshCount: planBRequests.refreshCount,
        acceptedActivityId: planBRequests.acceptedActivityId,
        refreshOfRequestId: planBRequests.refreshOfRequestId,
      })
      .from(planBRequests)
      .where(
        and(eq(planBRequests.id, nextId), eq(planBRequests.tripId, tripId)),
      )
      .limit(1);
    if (!row) {
      // The request itself is unknown or foreign: no source. A missing ancestor ends the walk.
      if (chain.length === 0) return null;
      break;
    }
    chain.push(row);
    nextId = row.refreshOfRequestId;
  }

  const shown = await getDb()
    .select({ placeId: options.placeId })
    .from(options)
    .where(
      inArray(
        options.requestId,
        chain.map((row) => row.id),
      ),
    );
  return {
    refreshCount: chain[0].refreshCount,
    // The session's state sits on the first request of the chain (the last one found walking back).
    chosenActivityId: chain[chain.length - 1].acceptedActivityId,
    shownPlaceIds: [...new Set(shown.map((row) => row.placeId))],
    refreshedBy: await findRefreshChild(tripId, requestId),
  };
}
