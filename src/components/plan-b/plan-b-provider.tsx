"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { PlanBDialog } from "@/components/plan-b/plan-b-dialog";
import { useTripData } from "@/components/trip-context";
import { dayTexts } from "@/components/trip-texts";
import type { TripDates } from "@/lib/planB/availability";
import { useAccept } from "@/lib/planB/useAccept";
import { usePlanB } from "@/lib/planB/usePlanB";
import type { Activity } from "@/shared/activity";

export type PlanBActions = {
  /** The device date (YYYY-MM-DD): "Plan B for rain" is offered on today's activities only. */
  today: string;
  /** Opens the pop-up; `trigger` is the element that gets the focus back when it closes (B-23). */
  open: (trigger: HTMLElement | null) => void;
  /** "Plan B for rain" on an outdoor activity (F23). */
  startRain: (activity: Activity, trigger: HTMLElement | null) => void;
};

export const PlanBContext = createContext<PlanBActions | null>(null);

/** The Plan B actions, or null where there is none (share link, or a day that is not a trip day). */
export function usePlanBActions(): PlanBActions | null {
  return useContext(PlanBContext);
}

/**
 * Owner link, trip day: holds the one Plan B session and the pop-up, so the "Change of plan?"
 * button and the "Plan B for rain" buttons on the activities share it. Closing the pop-up and
 * opening it again continues where the traveller was.
 */
export function PlanBProvider({ children }: { children: ReactNode }) {
  const { token, data, today, refreshTrip, showTrip, showToast } =
    useTripData();
  const { trip } = data;
  const [isOpen, setIsOpen] = useState(false);
  const triggerRef = useRef<HTMLElement | null>(null);
  const tripDates = useMemo<TripDates>(
    () => ({ startDate: trip.startDate, endDate: trip.endDate }),
    [trip.startDate, trip.endDate],
  );

  const planB = usePlanB({
    token,
    destination: trip.destination.location,
    tripDates,
    onPlanReloaded: showTrip,
  });
  const { accepted } = planB;
  const onAccepted = useCallback(
    (activity: Activity) => {
      accepted(activity);
      // The opener may be a "Plan B for rain" button whose activity is about to be replaced: the
      // focus then goes to "Change of plan?" instead (B-23).
      triggerRef.current = null;
      setIsOpen(false);
      // The toast says what the screen shows: if the day could not be reloaded, the traveller is
      // asked to reload (the choice itself is saved; REQ-2.6, CLAUDE.md 13.3).
      void refreshTrip().then((reloaded) =>
        showToast(reloaded ? dayTexts.planUpdated : dayTexts.planUpdatedReload),
      );
    },
    [accepted, refreshTrip, showToast],
  );
  const accept = useAccept({
    token,
    tripDates,
    onAccepted,
    onPlanChanged: planB.planChanged,
    onTripReloaded: showTrip,
  });

  const { startRain } = planB;
  const actions = useMemo<PlanBActions>(
    () => ({
      today,
      open: (trigger) => {
        triggerRef.current = trigger;
        setIsOpen(true);
      },
      startRain: (activity, trigger) => {
        triggerRef.current = trigger;
        setIsOpen(true);
        startRain(activity);
      },
    }),
    [startRain, today],
  );

  /** B-23: focus goes back to what opened the pop-up (some browsers do not focus a tapped button). */
  const returnFocus = useCallback(() => {
    const trigger = triggerRef.current;
    const target =
      trigger?.isConnected === true
        ? trigger
        : document.querySelector<HTMLElement>("[data-plan-b-trigger]");
    target?.focus();
  }, []);

  return (
    <PlanBContext.Provider value={actions}>
      {children}
      <PlanBDialog
        open={isOpen}
        onOpenChange={setIsOpen}
        onCloseFocus={returnFocus}
        planB={planB}
        accept={accept}
        destinationName={trip.destination.name}
        transport={trip.transport}
        today={today}
        activities={trip.activities}
      />
    </PlanBContext.Provider>
  );
}
