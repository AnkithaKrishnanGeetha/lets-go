"use client";

import { useState } from "react";
import { PlanBDialog } from "@/components/plan-b/plan-b-dialog";
import { dayTexts } from "@/components/trip-texts";
import { usePlanB } from "@/lib/planB/usePlanB";
import type { Trip } from "@/shared/trip";

type Props = { token: string; trip: Trip; today: string };

/**
 * The enabled "Change of plan?" button and its pop-up. The Plan B session lives here, so
 * closing the pop-up with X and opening it again continues where the traveller was.
 */
export function PlanBEntry({ token, trip, today }: Props) {
  const [open, setOpen] = useState(false);
  const planB = usePlanB({
    token,
    destination: trip.destination.location,
    tripDates: { startDate: trip.startDate, endDate: trip.endDate },
  });
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="min-h-11 rounded-full bg-teal-700 px-8 font-semibold text-white shadow-lg hover:bg-teal-600 focus-visible:ring-2 focus-visible:ring-teal-300"
      >
        {dayTexts.changeOfPlan}
      </button>
      <PlanBDialog
        open={open}
        onOpenChange={setOpen}
        planB={planB}
        destinationName={trip.destination.name}
        transport={trip.transport}
        today={today}
        activities={trip.activities}
      />
    </>
  );
}
