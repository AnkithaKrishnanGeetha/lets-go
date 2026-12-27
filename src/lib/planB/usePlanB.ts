"use client";

import { useCallback, useEffect, useReducer, useRef } from "react";
import { createPlanB, getTrip } from "@/lib/apiClient";
import { timeNow } from "@/lib/dayView";
import { todayIso } from "@/lib/tripForm/pastDates";
import { tripDaysMessage, type TripDates } from "./availability";
import type { Activity } from "@/shared/activity";
import type { GetTripResponse } from "@/shared/tripApi";
import type { DisruptionType, LatLng } from "@/shared/common";
import { MAX_REFRESHES } from "@/shared/planBApi";
import {
  getDeviceLocation,
  isLocationGranted,
  locationIfAllowed,
} from "./deviceLocation";
import { createLatestOnly } from "@/lib/latestOnly";
import { notFoundError, planBErrorFrom } from "./errors";
import { reloadedAffected } from "./reloadedAffected";
import { buildPlanBRequest } from "./requestBody";
import {
  canRefresh,
  initialPlanBState,
  planBReducer,
  type PlanBState,
} from "./session";

type Options = {
  token: string;
  /** The trip's destination: used when the traveller skips the location step. */
  destination: LatLng;
  /** The trip's dates, for the message when the server refuses a day that is not a trip day. */
  tripDates: TripDates;
  /**
   * Gives the page (the day view) the trip Plan B just reloaded after the plan changed: the same
   * data, so both show the same plan and no second request can fail in between.
   */
  onPlanReloaded?: (data: GetTripResponse) => void;
};

function isAbort(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

/**
 * The glue between the Plan B pop-up and the API: runs the reducer, builds the request from the
 * device clock at the tap (not the page's once-per-visit date; limitation: follow-up F20) and
 * calls createPlanB. All decisions are in session.ts, requestBody.ts and errors.ts (tested).
 */
export function usePlanB({
  token,
  destination,
  tripDates,
  onPlanReloaded,
}: Options) {
  const [state, dispatch] = useReducer(planBReducer, initialPlanBState);
  const stateRef = useRef<PlanBState>(state);
  const busyRef = useRef(false);
  const controllerRef = useRef<AbortController | null>(null);
  // B-25: every device-location request gets a number; only the newest answer counts, and
  // "Change location", "Skip" or a chosen place make older ones stale.
  const locationSeq = useRef(createLatestOnly());
  // The location in the state came from the trip-destination fallback of "Plan B for rain" (not
  // chosen by the traveller): a later reason tap must not reuse it silently (REQ-2.1, decision 24).
  const fromFallbackRef = useRef(false);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);
  useEffect(() => () => controllerRef.current?.abort(), []);

  // The server said the plan changed (an edit deleted or moved the named activity, C4). Every
  // search reloads the trip first while this is set, and it is cleared only when a reload
  // succeeded: a failed reload keeps it, so the next try reloads again (C4 review).
  const planStaleRef = useRef(false);

  /**
   * Every search goes through here: first requests, "Try again" and "Show other options". One
   * AbortController covers the reload and the request, so leaving the day (unmount) cancels
   * both, and a cancelled reload never starts a search.
   */
  const send = useCallback(
    async (
      kind: "first" | "refresh",
      reason: { type: DisruptionType; text: string },
      location: LatLng,
      affected: Activity | null,
      refreshOfRequestId?: string,
    ) => {
      const controller = new AbortController();
      controllerRef.current = controller;
      try {
        let target = affected;
        if (planStaleRef.current) {
          const fresh = await getTrip(token, controller.signal);
          if (controller.signal.aborted) return;
          if (fresh === null) {
            dispatch({ type: "failed", error: notFoundError(false) });
            return;
          }
          planStaleRef.current = false;
          onPlanReloaded?.(fresh);
          target = reloadedAffected(
            affected,
            fresh.trip.activities,
            todayIso(),
          );
          dispatch({ type: "plan_reloaded", affected: target });
        }

        const now = { day: todayIso(), time: timeNow() };
        const built = buildPlanBRequest({
          reason,
          location,
          now,
          affectedActivity: target ?? undefined,
          refreshOfRequestId,
        });
        if (!built.ok) {
          dispatch({
            type: "failed",
            error: { kind: "generic", message: built.message },
          });
          return;
        }
        const answer = await createPlanB(
          token,
          built.request,
          controller.signal,
        );
        if (controller.signal.aborted) return;
        dispatch({
          type: "answered",
          requestId: answer.requestId,
          options: answer.options,
          refreshCount: answer.refreshCount,
          affected: answer.affectedActivity,
        });
      } catch (error) {
        if (isAbort(error) || controller.signal.aborted) return;
        let planBError = planBErrorFrom(error, tripDaysMessage(tripDates));
        if (planBError.kind === "plan_changed") planStaleRef.current = true;
        if (planBError.kind === "not_found") {
          // Plan B switched off and a deleted trip both answer 404: ask the trip route which.
          const trip = await getTrip(token, controller.signal).catch(
            () => undefined,
          );
          if (controller.signal.aborted) return;
          if (trip !== undefined) planBError = notFoundError(trip !== null);
        }
        dispatch({ type: "failed", error: planBError });
      } finally {
        busyRef.current = false;
      }
    },
    [token, tripDates, onPlanReloaded],
  );

  /** Starts the first request of a session with what is in `current` (a second tap is ignored). */
  const startFirst = useCallback(
    (
      reason: { type: DisruptionType; text: string },
      location: LatLng,
      affected: Activity | null,
    ) => {
      if (busyRef.current) return;
      busyRef.current = true;
      dispatch({ type: "begin_first" });
      void send("first", reason, location, affected);
    },
    [send],
  );

  /**
   * Starts without the location step: waits at once, takes the device position if the browser
   * already allows it and sends. `fallback` is the trip destination for "Plan B for rain"; with
   * no fallback (a reason tap) a position that does not come sends the traveller to the step.
   */
  const startDirect = useCallback(
    async (
      reason: { type: DisruptionType; text: string },
      affected: Activity | null,
      fallback: LatLng | null,
    ) => {
      busyRef.current = true;
      dispatch({ type: "reason_chosen", reason, affected, direct: true });
      const seq = locationSeq.current.next();
      const device = await locationIfAllowed();
      if (!locationSeq.current.isCurrent(seq)) return; // the pop-up moved on meanwhile
      const location = device ?? fallback;
      fromFallbackRef.current = device === null && location !== null;
      if (!location) {
        busyRef.current = false;
        dispatch({ type: "direct_failed" });
        return;
      }
      dispatch({ type: "location_chosen", location });
      void send("first", reason, location, affected);
    },
    [send],
  );

  const chooseReason = useCallback(
    async (
      reason: { type: DisruptionType; text: string },
      shownNextUp: Activity | null,
    ) => {
      if (busyRef.current) return;
      const location = fromFallbackRef.current
        ? null
        : stateRef.current.location;
      if (location) {
        // The request names the activity the pop-up showed as "Next up", not a second reading of the clock.
        dispatch({ type: "reason_chosen", reason, affected: shownNextUp });
        startFirst(reason, location, shownNextUp);
        return;
      }
      // B-27: location already allowed in this browser: no location step. Asking the Permissions
      // API never prompts; the guard keeps a second tap out while it answers.
      busyRef.current = true;
      const granted = await isLocationGranted();
      if (granted) {
        void startDirect(reason, shownNextUp, null);
        return;
      }
      busyRef.current = false;
      const forgetLocation = fromFallbackRef.current;
      fromFallbackRef.current = false;
      dispatch({
        type: "reason_chosen",
        reason,
        affected: shownNextUp,
        forgetLocation,
      });
    },
    [startFirst, startDirect],
  );

  /** F23: "Plan B for rain" on an activity: no reason step, no location step. */
  const startRain = useCallback(
    (activity: Activity) => {
      if (busyRef.current) return;
      void startDirect({ type: "rain", text: "" }, activity, destination);
    },
    [startDirect, destination],
  );

  const chooseLocation = useCallback(
    (location: LatLng) => {
      const { reason, affected } = stateRef.current;
      locationSeq.current.bump(); // a device answer still on its way is now stale
      fromFallbackRef.current = false;
      dispatch({ type: "location_chosen", location });
      if (reason) startFirst(reason, location, affected);
    },
    [startFirst],
  );

  const requestDeviceLocation = useCallback(async () => {
    if (stateRef.current.locating) return;
    const seq = locationSeq.current.next();
    dispatch({ type: "locating" });
    const result = await getDeviceLocation();
    // A late answer (the browser prompt was left open and the traveller skipped, changed the
    // location or the reason meanwhile) must not start a second session (B-25).
    if (!locationSeq.current.isCurrent(seq)) return;
    if (stateRef.current.step !== "location") return;
    if (result.ok) chooseLocation(result.location);
    else dispatch({ type: "location_failed" });
  }, [chooseLocation]);

  const skipToDestination = useCallback(
    () => chooseLocation(destination),
    [chooseLocation, destination],
  );

  const refresh = useCallback(() => {
    const current = stateRef.current;
    if (busyRef.current || !current.reason || !current.location) return;
    if (current.refreshCount >= MAX_REFRESHES) {
      dispatch({ type: "begin_refresh" }); // shows "That's all we found nearby…", sends nothing
      return;
    }
    if (!canRefresh(current)) return;
    busyRef.current = true;
    dispatch({ type: "begin_refresh" });
    void send(
      "refresh",
      current.reason,
      current.location,
      current.affected,
      current.latestRequestId ?? undefined,
    );
  }, [send]);

  /** "Try again" after the first request failed (send reloads the plan first when needed). */
  const retry = useCallback(() => {
    const { reason, location, affected } = stateRef.current;
    if (reason && location) startFirst(reason, location, affected);
  }, [startFirst]);

  return {
    state,
    /** A choice was refused because the plan changed: the next search reloads the plan first. */
    planChanged: () => {
      planStaleRef.current = true;
    },
    chooseReason,
    chooseLocation,
    requestDeviceLocation,
    skipToDestination,
    refresh,
    retry,
    startRain,
    /** A choice was saved: the plan now holds `activity` instead of the affected one. */
    accepted: (activity: Activity) => dispatch({ type: "accepted", activity }),
    changeReason: () => {
      if (stateRef.current.busy) return; // the reducer ignores it too (B-20)
      locationSeq.current.bump();
      dispatch({ type: "change_reason" });
    },
    changeLocation: () => {
      if (stateRef.current.busy) return;
      locationSeq.current.bump();
      fromFallbackRef.current = false;
      dispatch({ type: "change_location" });
    },
    earlier: () => dispatch({ type: "earlier" }),
    newer: () => dispatch({ type: "newer" }),
    showOptions: () => dispatch({ type: "show_options" }),
  };
}
