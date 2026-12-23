"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { acceptPlanB } from "@/lib/apiClient";
import { timeNow } from "@/lib/dayView";
import { todayIso } from "@/lib/tripForm/pastDates";
import { tripDaysMessage } from "./availability";
import { acceptErrorFrom, type AcceptFailure } from "./errors";

export type PendingChoice = {
  requestId: string;
  optionId: string;
  name: string;
};

type Options = {
  token: string;
  tripDates: { startDate: string; endDate: string };
  /** The plan was saved: close the pop-up, reload the day, show the toast. */
  onAccepted: () => void;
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
      await acceptPlanB(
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
      onAccepted();
    } catch (caught) {
      if (controller.signal.aborted) return;
      setPending(null);
      setFailure({
        requestId: pending.requestId,
        error: acceptErrorFrom(caught, tripDaysMessage(tripDates)),
      });
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }, [pending, token, tripDates, onAccepted]);

  return { pending, saving, failure, ask, cancel, confirm };
}
