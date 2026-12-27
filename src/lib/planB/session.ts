import type { Activity } from "@/shared/activity";
import type { DisruptionType, LatLng } from "@/shared/common";
import { MAX_REFRESHES, type PlanBOption } from "@/shared/planBApi";
import type { PlanBError } from "./errors";

/**
 * The state of one Plan B pop-up (REQ-2.1, 2.3, 2.5), as a plain reducer so it can be tested
 * without React. A "session" is the first request and every "Show other options" after it; its
 * option sets are kept so the traveller can go back to an earlier one.
 */
export type PlanBStep =
  | "reason"
  | "location"
  | "waiting"
  | "options"
  | "none"
  | "all_found"
  | "error";

export type OptionSet = {
  requestId: string;
  options: PlanBOption[];
  /** The activity the server said these options replace (null: a choice is added). */
  affected: Activity | null;
};

export type PlanBState = {
  step: PlanBStep;
  reason: { type: DisruptionType; text: string } | null;
  /** In memory only, for this session; never stored. */
  location: LatLng | null;
  /** The device refused or timed out: the location step then shows the place box and a message. */
  locationFailed: boolean;
  /** Waiting for the device to answer after "Use my location" (up to 10 s). */
  locating: boolean;
  /** What the pop-up showed as "Next up" when the session started. */
  affected: Activity | null;
  /** The Plan B activity chosen in this session: another choice replaces this one (REQ-2.6). */
  chosen: Activity | null;
  sets: OptionSet[];
  /** Index in `sets` of the set on screen. */
  shown: number;
  /** The request a refresh must name: always the newest one (the server allows one refresh each). */
  latestRequestId: string | null;
  refreshCount: number;
  /** A request is on its way; a second tap meanwhile is ignored (REQ-2.1: one request). */
  busy: boolean;
  /** Which request is on its way, so an answer is filed correctly. */
  inFlight: "first" | "refresh" | null;
  /**
   * The request started without the location step (location already allowed, or "Plan B for
   * rain"): the waiting state then says where the location goes (decision 24).
   */
  discloseInWaiting: boolean;
  error: PlanBError | null;
};

export const initialPlanBState: PlanBState = {
  step: "reason",
  reason: null,
  location: null,
  locationFailed: false,
  locating: false,
  affected: null,
  chosen: null,
  sets: [],
  shown: 0,
  latestRequestId: null,
  refreshCount: 0,
  busy: false,
  inFlight: null,
  discloseInWaiting: false,
  error: null,
};

export type PlanBAction =
  | {
      type: "reason_chosen";
      reason: { type: DisruptionType; text: string };
      /** The "Next up" activity the pop-up showed when the reason was tapped. */
      affected: Activity | null;
      /** Starts waiting at once: the location is fetched without showing the location step. */
      direct?: boolean;
      /**
       * The stored location was not chosen by the traveller (the "Plan B for rain" fallback):
       * drop it and show the location step (REQ-2.1, decision 24).
       */
      forgetLocation?: boolean;
    }
  | { type: "direct_failed" }
  /** A choice was saved (REQ-2.6): the plan now holds this activity where the affected one was. */
  | { type: "accepted"; activity: Activity }
  | { type: "location_chosen"; location: LatLng }
  | { type: "locating" }
  | { type: "location_failed" }
  | { type: "change_reason" }
  | { type: "change_location" }
  | { type: "begin_first" }
  | { type: "begin_refresh" }
  | {
      type: "answered";
      requestId: string;
      options: PlanBOption[];
      refreshCount: number;
      affected: Activity | null;
    }
  | { type: "failed"; error: PlanBError }
  /** "Try again" reloaded the plan: the session is now about this activity (or none). */
  | { type: "plan_reloaded"; affected: Activity | null }
  | { type: "earlier" }
  | { type: "newer" }
  | { type: "show_options" };

/** May "Show other options" send a request? After 3 refreshes it must not (REQ-2.5). */
export function canRefresh(state: PlanBState): boolean {
  return (
    !state.busy &&
    state.latestRequestId !== null &&
    state.refreshCount < MAX_REFRESHES
  );
}

/** Fewer than 2 valid options: "Only a few options fit right now" (REQ-2.3). */
export function hasFewOptions(state: PlanBState): boolean {
  const set = state.sets[state.shown];
  return state.step === "options" && !!set && set.options.length < 2;
}

function newSession(state: PlanBState): PlanBState {
  return {
    ...state,
    chosen: null,
    sets: [],
    shown: 0,
    latestRequestId: null,
    refreshCount: 0,
    busy: false,
    inFlight: null,
    discloseInWaiting: false,
    error: null,
    affected: null,
  };
}

export function planBReducer(
  state: PlanBState,
  action: PlanBAction,
): PlanBState {
  switch (action.type) {
    case "reason_chosen":
      // B-20: a request is on its way; a tap meanwhile must not wipe the session.
      if (state.busy) return state;
      if (action.direct) {
        return {
          ...newSession(state),
          reason: action.reason,
          affected: action.affected,
          step: "waiting",
          busy: true,
          inFlight: "first",
          discloseInWaiting: true,
        };
      }
      if (action.forgetLocation) {
        return {
          ...newSession(state),
          reason: action.reason,
          affected: action.affected,
          location: null,
          step: "location",
        };
      }
      return {
        ...newSession(state),
        reason: action.reason,
        affected: action.affected,
        // With a known location the request starts straight away (the hook sends it).
        step: state.location ? "reason" : "location",
      };
    case "plan_reloaded":
      return { ...state, affected: action.affected };
    case "accepted":
      // The replaced activity is gone from the plan: a new session started with Change location
      // must name the activity that took its place, or the server refuses it (review of PR #36).
      return { ...state, affected: action.activity, chosen: action.activity };
    case "direct_failed":
      // The device did not give its position: fall back to the location step with its message.
      return {
        ...state,
        step: "location",
        busy: false,
        inFlight: null,
        locationFailed: true,
        locating: false,
        discloseInWaiting: false,
      };
    case "location_chosen":
      return {
        ...state,
        location: action.location,
        locationFailed: false,
        locating: false,
      };
    case "locating":
      return { ...state, locating: true, locationFailed: false };
    case "location_failed":
      return { ...state, locationFailed: true, locating: false };
    case "change_reason":
      if (state.busy) return state;
      return { ...newSession(state), reason: null, step: "reason" };
    case "change_location":
      if (state.busy) return state;
      return {
        ...newSession(state),
        affected: state.affected, // the same "Next up" activity; only the place changes
        location: null,
        locationFailed: false,
        locating: false,
        step: "location",
      };
    case "begin_first":
      if (state.busy) return state;
      return {
        ...newSession(state),
        step: "waiting",
        busy: true,
        inFlight: "first",
        // "Try again" after a direct start still skipped the location step: keep its sentence
        // (decision 24). After the location step it is false already.
        discloseInWaiting: state.discloseInWaiting,
        affected: state.affected, // chosen with the reason: what was shown as "Next up"
      };
    case "begin_refresh":
      if (state.busy) return state;
      // The 4th tap shows the "that's all" message without a request.
      if (state.refreshCount >= MAX_REFRESHES) {
        return { ...state, step: "all_found", error: null };
      }
      return {
        ...state,
        step: "waiting",
        busy: true,
        inFlight: "refresh",
        error: null,
      };
    case "answered": {
      const wasRefresh = state.inFlight === "refresh";
      const base = { ...state, busy: false, inFlight: null, error: null };
      if (action.options.length === 0) {
        // Nothing new: after a refresh the earlier sets stay reachable; the first request has none.
        return wasRefresh
          ? {
              ...base,
              step: "all_found",
              latestRequestId: action.requestId,
              refreshCount: action.refreshCount,
            }
          : {
              ...base,
              step: "none",
              sets: [
                {
                  requestId: action.requestId,
                  options: [],
                  affected: action.affected,
                },
              ],
              shown: 0,
              latestRequestId: action.requestId,
              refreshCount: action.refreshCount,
            };
      }
      const sets = [
        ...(wasRefresh ? state.sets : []),
        {
          requestId: action.requestId,
          options: action.options,
          affected: action.affected,
        },
      ];
      return {
        ...base,
        step: "options",
        sets,
        shown: sets.length - 1,
        latestRequestId: action.requestId,
        refreshCount: action.refreshCount,
      };
    }
    case "failed": {
      const base = { ...state, busy: false, inFlight: null };
      if (action.error.kind === "refresh_limit_reached") {
        return { ...base, step: "all_found", error: null };
      }
      // A failed refresh keeps the options on screen with the message above them, so the
      // button stays usable (a rate limit shows a message only, decision of 11b).
      if (state.inFlight === "refresh" && state.sets.length > 0) {
        return { ...base, step: "options", error: action.error };
      }
      return { ...base, step: "error", error: action.error };
    }
    // Moving between sets clears an old error message: it belonged to the set that was on screen.
    case "earlier":
      if (state.shown === 0) return state;
      return { ...state, step: "options", shown: state.shown - 1, error: null };
    case "newer":
      if (state.shown >= state.sets.length - 1) return state;
      return { ...state, step: "options", shown: state.shown + 1, error: null };
    case "show_options":
      // From "That's all we found nearby": back to the newest options that were found.
      if (state.sets.length === 0) return state;
      return {
        ...state,
        step: "options",
        shown: state.sets.length - 1,
        error: null,
      };
  }
}

/**
 * What choosing a card of `set` replaces (REQ-2.6, decision log #46): the Plan B activity already
 * chosen in this session (another choice updates that same activity), else the activity the
 * server named for that set. Null: the choice is added to today's plan. The header, the
 * confirmation and the accept request all use this, so what is shown is what is saved.
 */
export function replacementFor(
  state: Pick<PlanBState, "chosen">,
  set: Pick<OptionSet, "affected"> | undefined,
): Activity | null {
  return state.chosen ?? set?.affected ?? null;
}
