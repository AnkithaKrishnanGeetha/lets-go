import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import type { Activity } from "../../shared/activity";
import type { DisruptionType } from "../../shared/common";
import type { Option } from "../../shared/option";
import { getDb } from "./client";
import { events, options, planBRequests } from "./schema";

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
  options: Option[];
};

/**
 * Saves a Plan B request, the options shown and the anonymous event in ONE transaction:
 * either all of it or none. The event holds no trip content (CLAUDE.md §7.7).
 */
export async function insertPlanBRequest(
  request: NewPlanBRequest,
): Promise<string> {
  return getDb().transaction(async (tx) => {
    const [saved] = await tx
      .insert(planBRequests)
      .values({
        tripId: request.tripId,
        refreshOfRequestId: request.refreshOfRequestId,
        refreshCount: request.refreshCount,
        disruptionType: request.disruptionType,
        affectedActivity: request.affectedActivity,
      })
      .returning({ id: planBRequests.id });
    if (request.options.length > 0) {
      await tx.insert(options).values(
        request.options.map((option) => ({
          id: option.id,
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
    });
    return saved.id;
  });
}

export type RefreshSource = {
  /** How many refreshes the earlier request already was (0 = a first request). */
  refreshCount: number;
  /** The place IDs of every option shown in this Plan B session so far. */
  shownPlaceIds: string[];
  /** True when this request was already refreshed: only the newest request of a session can be. */
  alreadyRefreshed: boolean;
};

/** True when a database error is the unique-index refusal of a second refresh of one request. */
export function isDuplicateRefresh(error: unknown): boolean {
  // Drizzle wraps the driver's error; the Postgres error is in `cause`.
  const inner =
    typeof error === "object" && error !== null && "cause" in error
      ? (error as { cause: unknown }).cause
      : error;
  const { code, constraint_name } = (inner ?? {}) as {
    code?: string;
    constraint_name?: string;
  };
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
  const chain: { id: string; refreshCount: number }[] = [];
  let nextId: string | null = requestId;
  while (nextId !== null && chain.length < MAX_CHAIN) {
    const [row] = await getDb()
      .select({
        id: planBRequests.id,
        refreshCount: planBRequests.refreshCount,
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
  const [newer] = await getDb()
    .select({ id: planBRequests.id })
    .from(planBRequests)
    .where(eq(planBRequests.refreshOfRequestId, requestId))
    .limit(1);
  return {
    refreshCount: chain[0].refreshCount,
    shownPlaceIds: [...new Set(shown.map((row) => row.placeId))],
    alreadyRefreshed: newer !== undefined,
  };
}
