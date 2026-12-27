import "server-only";
import {
  findRefreshChild,
  findRefreshSource,
  findStoredOptions,
  insertPlanBRequest,
  isDuplicateRefresh,
  isTripGone,
  type StoredRefresh,
} from "@/server/db/planBQueries";
import { rowToTrip } from "@/server/db/rowToTrip";
import { log } from "@/server/logging/log";
import { currentRequestId } from "@/server/logging/requestContext";
import { traced } from "@/server/logging/traced";
import { checkRateLimit } from "@/server/ratelimit/rateLimit";
import { planBRule } from "@/server/ratelimit/rateLimitRules";
import { findTripByOwnerToken } from "@/server/tokens/findTripByOwnerToken";
import { dayNumber } from "@/shared/common";
import type { Activity } from "@/shared/activity";
import type { Option } from "@/shared/option";
import type { Trip } from "@/shared/trip";
import {
  MAX_REFRESHES,
  type PlanBRequest,
  type PlanBResponse,
} from "@/shared/planBApi";
import { buildSituation } from "./buildSituation";
import { findAlreadyPlanned } from "./findAlreadyPlanned";
import { getPlanB } from "./getPlanB";
import { createGoogleProviders } from "./googlePlanBProviders";
import { resolveAffectedActivity } from "./resolveAffectedActivity";
import type { PlanBProviders } from "./types";

/** What the route turns into a response. Expected problems are results, not exceptions. */
export type RequestPlanBResult =
  | { kind: "ok"; response: PlanBResponse }
  | { kind: "not_found" }
  | { kind: "outside_trip_dates" }
  | { kind: "refresh_limit_reached" }
  | { kind: "rate_limited"; retryAfterSeconds: number }
  | { kind: "invalid"; path: string; message: string };

// A refresh of options that were already refreshed with a DIFFERENT reason is refused. With the
// same reason it is a retry (the answer was lost, or two taps arrived together) and gets the saved
// answer again, see `replaySavedRefresh`.
const alreadyRefreshed: RequestPlanBResult = {
  kind: "invalid",
  path: "refreshOfRequestId",
  message: "Those options were already refreshed. Please use the latest ones.",
};

/**
 * One Plan B request for the trip behind an owner token (REQ-2.1, 2.2, 2.3, 2.5):
 * checks that today is a trip day, finds the affected activity, runs the engine, saves the
 * request, its options and an anonymous event, and returns the options for the cards.
 * The route runs this inside `withRequestId`, so the engine's log lines carry the request ID (F8).
 * Nothing about the trip, the place or the text is logged.
 */
/** The target activity changed while the providers were searching (an edit, C4): try again. */
const planChanged: RequestPlanBResult = {
  kind: "invalid",
  path: "affectedActivity",
  message: "Your plan changed while we were looking. Please try again.",
};

export const requestPlanB = traced(
  "planb/requestPlanB.ts",
  "requestPlanB",
  async (
    ownerToken: string,
    request: PlanBRequest,
    providers: PlanBProviders = createGoogleProviders(currentRequestId()),
  ): Promise<RequestPlanBResult> => {
    const stored = await findTripByOwnerToken(ownerToken);
    if (!stored) return { kind: "not_found" };
    const trip = rowToTrip(stored.trip, stored.activities);

    // Plan B only works on a trip day (REQ-2.1). Day numbers, not text order.
    const today = dayNumber(request.now.day);
    if (today < dayNumber(trip.startDate) || today > dayNumber(trip.endDate)) {
      return { kind: "outside_trip_dates" };
    }

    let refreshCount = 0;
    let excludedPlaceIds: string[] = [];
    // Set for a refresh after a choice: the row that choice made, read by ID (see below).
    let chosenActivityId: string | null = null;
    if (request.refreshOfRequestId) {
      const source = await findRefreshSource(
        stored.trip.id,
        request.refreshOfRequestId,
      );
      if (!source) {
        return {
          kind: "invalid",
          path: "refreshOfRequestId",
          message: "We couldn't find the earlier options. Please start again.",
        };
      }
      // Only the newest options of a session can be refreshed: reusing an older request ID must not
      // skip the limit or show places again (REQ-2.5). The same reason again is a retry: it gets
      // the refresh that was already saved, without spending another refresh.
      if (source.refreshedBy) {
        return replaySavedRefresh(source.refreshedBy, trip, request);
      }
      if (source.refreshCount >= MAX_REFRESHES) {
        return { kind: "refresh_limit_reached" };
      }
      refreshCount = source.refreshCount + 1;
      excludedPlaceIds = source.shownPlaceIds;
      chosenActivityId = source.chosenActivityId;
    }

    // Before any choice, a refresh finds the activity exactly like a first request (REQ-2.1: the one
    // the caller names, which must be on today's plan, else the next upcoming one). After a choice
    // that row has another name and time, so the caller's copy would no longer match and "the next
    // upcoming activity" could be a different one: the refresh then keeps the SAME row, by ID
    // (REQ-2.5, 2.6; decision #39), and ignores the caller's copy.
    const affected = chosenActivityId
      ? chosenActivityOf(stored, trip, chosenActivityId, request.now.day)
      : resolveAffectedActivity(
          trip.activities,
          request.now,
          request.affectedActivity,
        );
    if (!affected.ok) {
      return {
        kind: "invalid",
        path: "affectedActivity",
        message: "That activity is not on today's plan.",
      };
    }

    // The last step before Google is called: only requests that really cost something are counted
    // (follow-up F5). Unknown tokens, wrong days, bad input and saved refreshes never get here.
    const limit = await checkRateLimit(planBRule(), ownerToken);
    if (!limit.allowed) {
      return {
        kind: "rate_limited",
        retryAfterSeconds: limit.retryAfterSeconds,
      };
    }

    const situation = buildSituation(
      trip,
      request,
      affected.activity,
      excludedPlaceIds,
    );
    const found = await getPlanB(situation, providers);

    let saved: Awaited<ReturnType<typeof insertPlanBRequest>>;
    try {
      saved = await insertPlanBRequest({
        tripId: stored.trip.id,
        anonymousTripId: stored.trip.anonymousTripId,
        refreshOfRequestId: request.refreshOfRequestId ?? null,
        refreshCount,
        disruptionType: request.disruption.type,
        affectedActivity: affected.activity ?? null,
        affectedActivityId: affectedActivityId(stored, trip, affected.activity),
        options: found,
      });
    } catch (error) {
      // Two refreshes of the same options at the same moment: the database let only one through.
      if (isDuplicateRefresh(error)) {
        const winner = await findRefreshChild(
          stored.trip.id,
          request.refreshOfRequestId as string,
        );
        return winner
          ? replaySavedRefresh(winner, trip, request)
          : alreadyRefreshed;
      }
      // The trip was deleted while the providers were running (REQ-2.6: "This trip no longer exists").
      if (isTripGone(error)) return { kind: "not_found" };
      throw error;
    }
    // Deleted while the providers were searching: nothing was saved.
    if (saved.kind === "trip_gone") return { kind: "not_found" };
    if (saved.kind === "activity_gone") return planChanged;
    const requestId = saved.id;

    log("info", "plan_b.request", {
      disruption: request.disruption.type,
      count: found.length,
      ok: true,
    });

    return {
      kind: "ok",
      response: toResponse(
        requestId,
        refreshCount,
        found,
        trip,
        request,
        affected.activity ?? null,
      ),
    };
  },
);

/**
 * The activity a Plan B choice made, by its row ID; none when it was deleted in the meantime or
 * an edit moved it off today (Plan B only replaces today's activities, REQ-2.1).
 */
function chosenActivityOf(
  stored: { activities: { id: string }[] },
  trip: Trip,
  id: string,
  today: string,
): { ok: true; activity: Activity | undefined } {
  const index = stored.activities.findIndex((row) => row.id === id);
  const activity = index >= 0 ? trip.activities[index] : undefined;
  return { ok: true, activity: activity?.day === today ? activity : undefined };
}

/** The database row of the affected activity (`trip.activities` is in the same order as the rows). */
function affectedActivityId(
  stored: { activities: { id: string }[] },
  trip: Trip,
  affected: Activity | undefined,
): string | null {
  if (!affected) return null;
  const index = trip.activities.indexOf(affected);
  return index >= 0 ? stored.activities[index].id : null;
}

/** The cards for the screen: the options plus the "Already planned" note for each. */
function toResponse(
  requestId: string,
  refreshCount: number,
  found: Option[],
  trip: Trip,
  request: PlanBRequest,
  affected: Activity | null,
): PlanBResponse {
  return {
    requestId,
    affectedActivity: affected,
    refreshCount,
    options: found.map((option) => {
      const alreadyPlanned = findAlreadyPlanned(
        trip.activities,
        option.placeId,
        request.now,
      );
      return { ...option, ...(alreadyPlanned && { alreadyPlanned }) };
    }),
  };
}

/**
 * The refresh of these options was already saved. A retry with the SAME reason type (the answer
 * was lost on the way, or a second tap arrived together with the first) gets that saved answer:
 * no engine run, no new refresh used, nothing new stored. The reason TYPE is the only thing
 * compared, because the location and the free text are deliberately not stored. A different
 * reason is refused: only the newest options can be refreshed.
 */
async function replaySavedRefresh(
  saved: StoredRefresh,
  trip: Trip,
  request: PlanBRequest,
): Promise<RequestPlanBResult> {
  if (saved.disruptionType !== request.disruption.type) return alreadyRefreshed;
  const found = await findStoredOptions(saved.id);
  // The saved request's own target as it is now (null when it was deleted since).
  const affected =
    trip.activities.find((a) => a.id === saved.affectedActivityId) ?? null;
  return {
    kind: "ok",
    response: toResponse(
      saved.id,
      saved.refreshCount,
      found,
      trip,
      request,
      affected,
    ),
  };
}
