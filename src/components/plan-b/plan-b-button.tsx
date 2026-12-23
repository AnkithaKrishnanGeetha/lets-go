"use client";

import { usePlanBActions } from "@/components/plan-b/plan-b-provider";
import { dayTexts } from "@/components/trip-texts";

/** The enabled "Change of plan?" button (REQ-2.1): opens the Plan B pop-up. */
export function PlanBButton() {
  const actions = usePlanBActions();
  return (
    <button
      type="button"
      data-plan-b-trigger
      onClick={(event) => actions?.open(event.currentTarget)}
      className="min-h-11 rounded-full bg-teal-700 px-8 font-semibold text-white shadow-lg hover:bg-teal-600 focus-visible:ring-2 focus-visible:ring-teal-300"
    >
      {dayTexts.changeOfPlan}
    </button>
  );
}
