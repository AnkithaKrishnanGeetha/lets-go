"use client";

import { useCallback, useEffect, useReducer, useRef } from "react";
import { createPlanB, getTrip } from "@/lib/apiClient";
import { timeNow } from "@/lib/dayView";
import { todayIso } from "@/lib/tripForm/pastDates";
import type { Activity } from "@/shared/activity";
import type { DisruptionType, LatLng } from "@/shared/common";
import { MAX_REFRESHES } from "@/shared/planBApi";
import { getDeviceLocation } from "./deviceLocation";
import { notFoundError, planBErrorFrom } from "./errors";
import { nextUpActivity } from "./nextUp";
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
  /** The trip's activities; the next upcoming one today is what the Plan B is "instead of". */
  activities: Activity[];
};

function isAbort(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

/**
 * The glue between the Plan B pop-up and the API: runs the reducer, builds the request from the
 * device clock at the tap (not the page's once-per-visit date; limitation: follow-up F20) and
 * calls createPlanB. All decisions are in session.ts, requestBody.ts and errors.ts (tested).
 */
export function usePlanB({ token, destination, activities }: Options) {
  const [state, dispatch] = useReducer(planBReducer, initialPlanBState);
  const stateRef = useRef<PlanBState>(state);
  const busyRef = useRef(false);
  const controllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);
  useEffect(() => () => controllerRef.current?.abort(), []);

  const send = useCallback(
    async (
      kind: "first" | "refresh",
      reason: { type: DisruptionType; text: string },
      location: LatLng,
      affected: Activity | null,
      refreshOfRequestId?: string,
    ) => {
      const now = { day: todayIso(), time: timeNow() };
      const built = buildPlanBRequest({
        reason,
        location,
        now,
        affectedActivity: affected ?? undefined,
        refreshOfRequestId,
      });
      if (!built.ok) {
        dispatch({
          type: "failed",
          error: { kind: "generic", message: built.message },
        });
        busyRef.current = false;
        return;
      }
      const controller = new AbortController();
      controllerRef.current = controller;
      try {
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
        });
      } catch (error) {
        if (isAbort(error) || controller.signal.aborted) return;
        let planBError = planBErrorFrom(error);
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
    [token],
  );

  /** Starts the first request of a session with what is in `current` (a second tap is ignored). */
  const startFirst = useCallback(
    (reason: { type: DisruptionType; text: string }, location: LatLng) => {
      if (busyRef.current) return;
      busyRef.current = true;
      const now = { day: todayIso(), time: timeNow() };
      const affected = nextUpActivity(activities, now) ?? null;
      dispatch({ type: "begin_first", affected });
      void send("first", reason, location, affected);
    },
    [activities, send],
  );

  const chooseReason = useCallback(
    (reason: { type: DisruptionType; text: string }) => {
      const { location } = stateRef.current;
      dispatch({ type: "reason_chosen", reason });
      if (location) startFirst(reason, location);
    },
    [startFirst],
  );

  const chooseLocation = useCallback(
    (location: LatLng) => {
      const { reason } = stateRef.current;
      dispatch({ type: "location_chosen", location });
      if (reason) startFirst(reason, location);
    },
    [startFirst],
  );

  const requestDeviceLocation = useCallback(async () => {
    const result = await getDeviceLocation();
    // A late answer (the browser prompt was left open and the traveller skipped meanwhile) must
    // not start a second session: only the location step may take a device position.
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

  /** "Try again" after the first request failed. */
  const retry = useCallback(() => {
    const { reason, location } = stateRef.current;
    if (reason && location) startFirst(reason, location);
  }, [startFirst]);

  return {
    state,
    chooseReason,
    chooseLocation,
    requestDeviceLocation,
    skipToDestination,
    refresh,
    retry,
    changeReason: () => dispatch({ type: "change_reason" }),
    changeLocation: () => dispatch({ type: "change_location" }),
    earlier: () => dispatch({ type: "earlier" }),
    newer: () => dispatch({ type: "newer" }),
    showOptions: () => dispatch({ type: "show_options" }),
  };
}
