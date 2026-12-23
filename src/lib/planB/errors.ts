import { ApiClientError } from "@/lib/apiClient";

export type PlanBErrorKind =
  | "offline"
  | "rate_limited"
  | "outside_trip_dates"
  | "refresh_limit_reached"
  | "not_found"
  | "unavailable"
  | "trip_gone"
  | "generic";

export type PlanBError = { kind: PlanBErrorKind; message: string };

export const planBErrorTexts = {
  offline: "You're offline. Plan B needs an internet connection.",
  rateLimited:
    "You've tried Plan B a lot just now. Please wait a few minutes and try again.",
  outsideTripDates:
    "Plan B works on your trip days. To change your dates, edit your trip.",
  allFound: "That's all we found nearby. Try a different reason or location.",
  unavailable: "Plan B isn't available yet.",
  tripGone: "This trip no longer exists.",
  generic: "Something went wrong. Try again.",
  invalidChoice:
    "We couldn't use that option. Please start Plan B again from the day.",
} as const;

/**
 * Turns what createPlanB threw into a state the screen can show. A 404 is ambiguous (Plan B
 * switched off and a deleted trip both answer not_found), so it comes back as "not_found" and
 * the caller asks the trip route which of the two it is (see notFoundError).
 */
export function planBErrorFrom(
  error: unknown,
  /** The trip-days sentence of REQ-2.1, with the dates; used for outside_trip_dates. */
  outsideTripDatesMessage: string = planBErrorTexts.outsideTripDates,
): PlanBError {
  if (!(error instanceof ApiClientError)) {
    return { kind: "generic", message: planBErrorTexts.generic };
  }
  if (error.status === 0) {
    return { kind: "offline", message: planBErrorTexts.offline };
  }
  if (error.status === 429 && error.code === "rate_limited") {
    return {
      kind: "rate_limited",
      message: error.message || planBErrorTexts.rateLimited,
    };
  }
  if (error.code === "outside_trip_dates") {
    return {
      kind: "outside_trip_dates",
      message: outsideTripDatesMessage,
    };
  }
  if (error.code === "refresh_limit_reached") {
    return { kind: "refresh_limit_reached", message: planBErrorTexts.allFound };
  }
  if (error.status === 404) {
    return { kind: "not_found", message: planBErrorTexts.unavailable };
  }
  return { kind: "generic", message: planBErrorTexts.generic };
}

/** After a 404: does the trip still exist (Plan B is just off) or is it gone? */
export function notFoundError(tripStillExists: boolean): PlanBError {
  return tripStillExists
    ? { kind: "unavailable", message: planBErrorTexts.unavailable }
    : { kind: "trip_gone", message: planBErrorTexts.tripGone };
}

/** A failed "Confirm", with the option set it was tapped in. */
export type AcceptFailure = { requestId: string; error: PlanBError };

/**
 * The accept error to show above the cards: only while the set it belongs to is on screen. After
 * "Show other options", "Earlier options" or a new reason the message is gone (review of 11e).
 */
export function acceptErrorToShow(
  failure: AcceptFailure | null,
  shownRequestId: string | undefined,
): PlanBError | null {
  return failure && failure.requestId === shownRequestId ? failure.error : null;
}

/**
 * What went wrong when "Confirm" was tapped (REQ-2.6). A 404 here means the trip is gone (Plan B
 * was on, or the options would not have been shown); `invalid_request` means the request or option
 * is not this trip's.
 */
export function acceptErrorFrom(
  error: unknown,
  outsideTripDatesMessage: string = planBErrorTexts.outsideTripDates,
): PlanBError {
  if (!(error instanceof ApiClientError)) {
    return { kind: "generic", message: planBErrorTexts.generic };
  }
  if (error.status === 0) {
    return { kind: "offline", message: planBErrorTexts.offline };
  }
  if (error.status === 404) {
    return { kind: "trip_gone", message: planBErrorTexts.tripGone };
  }
  if (error.code === "outside_trip_dates") {
    return { kind: "outside_trip_dates", message: outsideTripDatesMessage };
  }
  if (error.code === "invalid_request") {
    return { kind: "generic", message: planBErrorTexts.invalidChoice };
  }
  return { kind: "generic", message: planBErrorTexts.generic };
}
