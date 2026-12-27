import "server-only";
import {
  commitAccept,
  findOptionOfRequest,
  findRequestForAccept,
  tripExists,
} from "@/server/db/acceptQueries";
import { log } from "@/server/logging/log";
import { traced } from "@/server/logging/traced";
import { findTripByOwnerToken } from "@/server/tokens/findTripByOwnerToken";
import type { Activity } from "@/shared/activity";
import { dayNumber } from "@/shared/common";
import type { Option } from "@/shared/option";
import type { AcceptPlanBRequest } from "@/shared/planBApi";
import { activityTypeForCategory } from "./activityTypeForCategory";
import { isOfferedFor } from "./restrictedCategories";

/** What the route turns into a response. Expected problems are results, not exceptions. */
export type AcceptPlanBResult =
  | { kind: "ok"; activity: Activity }
  | { kind: "not_found" }
  | { kind: "outside_trip_dates" }
  | { kind: "invalid"; path: string; message: string };

const unknownRequest: AcceptPlanBResult = {
  kind: "invalid",
  path: "requestId",
  message: "We couldn't find those options. Please start again.",
};
const unknownOption: AcceptPlanBResult = {
  kind: "invalid",
  path: "optionId",
  message: "That option isn't one of the options shown. Please start again.",
};

/**
 * A request or option that is not found is "unknown", unless the trip was deleted in the meantime
 * (its requests and options went with it): then the answer is "This trip no longer exists" (REQ-2.6).
 */
async function notFoundOr(
  result: AcceptPlanBResult,
  tripId: string,
): Promise<AcceptPlanBResult> {
  return (await tripExists(tripId)) ? result : { kind: "not_found" };
}

/** The activity the plan gets for an option, at the caller's day and time (REQ-2.6). */
function activityFor(option: Option, now: AcceptPlanBRequest["now"]): Activity {
  return {
    day: now.day,
    time: now.time,
    name: option.name,
    place: {
      name: option.name,
      placeId: option.placeId,
      location: option.location,
    },
    type: activityTypeForCategory(option.category),
    isPlanB: true,
  };
}

/**
 * Accepts one option of a saved Plan B request for the trip behind an owner token (REQ-2.6):
 * the affected activity is replaced by the option, or the option is added when there was none.
 * The option is read from what was saved for the request, never from the caller. The traveller can
 * change their choice within a Plan B session: choosing another option of the session changes the
 * activity of the earlier choice (it is not added twice); the same option again (a double tap)
 * gets the same answer and changes nothing. The route runs this inside `withRequestId`. Nothing about the trip is logged.
 */
/** The confirmation showed another replacement than the plan now holds (an edit changed it). */
const planChanged: AcceptPlanBResult = {
  kind: "invalid",
  path: "affectedActivityId",
  message:
    "Your plan changed while you were choosing. Please look for Plan B again.",
};

export const acceptPlanB = traced(
  "planb/acceptPlanB.ts",
  "acceptPlanB",
  async (
    ownerToken: string,
    requestId: string,
    input: AcceptPlanBRequest,
  ): Promise<AcceptPlanBResult> => {
    const stored = await findTripByOwnerToken(ownerToken);
    if (!stored) return { kind: "not_found" };
    const { trip } = stored;

    // Like Plan B itself, accepting only works on a trip day (REQ-2.1, decision #37).
    const today = dayNumber(input.now.day);
    if (today < dayNumber(trip.startDate) || today > dayNumber(trip.endDate)) {
      return { kind: "outside_trip_dates" };
    }

    // Trip ownership: a request of another trip is "unknown", exactly like a made-up ID.
    const request = await findRequestForAccept(trip.id, requestId);
    if (!request) return notFoundOr(unknownRequest, trip.id);
    const option = await findOptionOfRequest(requestId, input.optionId);
    if (!option) return notFoundOr(unknownOption, trip.id);
    // F11: a clinic must not reach other reasons.
    if (!isOfferedFor(option.category, request.disruptionType)) {
      return unknownOption;
    }

    const result = await commitAccept({
      tripId: trip.id,
      anonymousTripId: trip.anonymousTripId,
      requestId,
      option,
      activity: activityFor(option, input.now),
      affectedActivityId: input.affectedActivityId,
    });
    if (result.kind === "gone") return { kind: "not_found" };
    if (result.kind === "outside_trip_dates") return result;
    if (result.kind === "plan_changed") return planChanged;
    if (result.kind === "unchanged") {
      return { kind: "ok", activity: result.activity };
    }

    log("info", "plan_b.accept", {
      disruption: request.disruptionType,
      ok: true,
    });
    return { kind: "ok", activity: result.activity };
  },
);
