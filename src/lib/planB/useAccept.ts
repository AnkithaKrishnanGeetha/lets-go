"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { acceptPlanB, getTrip } from "@/lib/apiClient";
import { timeNow } from "@/lib/dayView";
import { todayIso } from "@/lib/tripForm/pastDates";
import { tripDaysMessage, type TripDates } from "./availability";
import { acceptErrorFrom, notFoundError, type AcceptFailure } from "./errors";
import type { Activity } from "@/shared/activity";

export type PendingChoice = {
  requestId: string;
  optionId: string;
  name: string;
};

type Options = {
  token: string;
  tripDates: TripDates;
  /** The plan was saved with `activity`: close the pop-up, reload the day, show the toast. */
  onAccepted: (activity: Activity) => void;
};

/**
 * "Choose this" -> confirmation -> acceptPlanB (REQ-2.6). Glue only: the owner token goes in the
 * Authorization header inside apiClient, the card's own request and option IDs are sent, and the
 * day and time are the device's at the tap (follow-up F20). A failure leaves the pop-up open with
 * a message above the cards, and the cards stay usable.
 */
export function useAccept({ token, tripDates, onAccepted }: Options) {
  const [pending, setPending] = useState<PendingChoice | null>(null);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<AcceptFailure | null>(null);
  const savingRef = useRef(false);
  const controllerRef = useRef<AbortController | null>(null);
  useEffect(() => () => controllerRef.current?.abort(), []);

  const ask = useCallback((choice: PendingChoice) => {
    if (savingRef.current) return;
    setFailure(null);
    setPending(choice);
  }, []);

  const cancel = useCallback(() => {
    if (savingRef.current) return;
    setPending(null);
  }, []);

  const confirm = useCallback(async () => {
    if (!pending || savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    const controller = new AbortController();
    controllerRef.current = controller;
    try {
      const answer = await acceptPlanB(
        token,
        pending.requestId,
        {
          optionId: pending.optionId,
          now: { day: todayIso(), time: timeNow() },
        },
        controller.signal,
      );
      if (controller.signal.aborted) return;
      setPending(null);
      onAccepted(answer.activity);
    } catch (caught) {
      if (controller.signal.aborted) return;
      let error = acceptErrorFrom(caught, tripDaysMessage(tripDates));
      if (error.kind === "not_found") {
        // Plan B switched off and a deleted trip both answer 404: ask the trip route which.
        const trip = await getTrip(token, controller.signal).catch(
          () => undefined,
        );
        if (controller.signal.aborted) return;
        error =
          trip === undefined
            ? { kind: "generic", message: error.message }
            : notFoundError(trip !== null);
      }
      setPending(null);
      setFailure({ requestId: pending.requestId, error });
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }, [pending, token, tripDates, onAccepted]);

  return { pending, saving, failure, ask, cancel, confirm };
}
