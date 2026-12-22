import "server-only";
import { findTripByOwnerTokenHash } from "@/server/db/tripQueries";
import {
  findRefreshSource,
  insertPlanBRequest,
  isDuplicateRefresh,
} from "@/server/db/planBQueries";
import { rowToTrip } from "@/server/db/rowToTrip";
import { log } from "@/server/logging/log";
import { currentRequestId } from "@/server/logging/requestContext";
import { traced } from "@/server/logging/traced";
import { hashToken } from "@/server/tokens/hashToken";
import { isWellFormedToken } from "@/server/tokens/isWellFormedToken";
import { dayNumber } from "@/shared/common";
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
  | { kind: "invalid"; path: string; message: string };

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
export const requestPlanB = traced(
  "planb/requestPlanB.ts",
  "requestPlanB",
  async (
    ownerToken: string,
    request: PlanBRequest,
    providers: PlanBProviders = createGoogleProviders(currentRequestId()),
  ): Promise<RequestPlanBResult> => {
    if (!isWellFormedToken(ownerToken)) return { kind: "not_found" };
    const stored = await findTripByOwnerTokenHash(hashToken(ownerToken));
    if (!stored) return { kind: "not_found" };
    const trip = rowToTrip(stored.trip, stored.activities);

    // Plan B only works on a trip day (REQ-2.1). Day numbers, not text order.
    const today = dayNumber(request.now.day);
    if (today < dayNumber(trip.startDate) || today > dayNumber(trip.endDate)) {
      return { kind: "outside_trip_dates" };
    }

    let refreshCount = 0;
    let excludedPlaceIds: string[] = [];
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
      // Only the newest options of a session can be refreshed. Reusing an older request ID would
      // skip the limit and show places again (REQ-2.5).
      if (source.alreadyRefreshed) return alreadyRefreshed;
      if (source.refreshCount >= MAX_REFRESHES) {
        return { kind: "refresh_limit_reached" };
      }
      refreshCount = source.refreshCount + 1;
      excludedPlaceIds = source.shownPlaceIds;
    }

    const affected = resolveAffectedActivity(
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

    const situation = buildSituation(
      trip,
      request,
      affected.activity,
      excludedPlaceIds,
    );
    const found = await getPlanB(situation, providers);

    let requestId: string;
    try {
      requestId = await insertPlanBRequest({
        tripId: stored.trip.id,
        anonymousTripId: stored.trip.anonymousTripId,
        refreshOfRequestId: request.refreshOfRequestId ?? null,
        refreshCount,
        disruptionType: request.disruption.type,
        affectedActivity: affected.activity ?? null,
        options: found,
      });
    } catch (error) {
      // Two refreshes of the same options at the same moment: the database let only one through.
      if (isDuplicateRefresh(error)) return alreadyRefreshed;
      throw error;
    }

    log("info", "plan_b.request", {
      disruption: request.disruption.type,
      count: found.length,
      ok: true,
    });

    return {
      kind: "ok",
      response: {
        requestId,
        refreshCount,
        options: found.map((option) => {
          const alreadyPlanned = findAlreadyPlanned(
            trip.activities,
            option.placeId,
            request.now.day,
          );
          return { ...option, ...(alreadyPlanned && { alreadyPlanned }) };
        }),
      },
    };
  },
);
