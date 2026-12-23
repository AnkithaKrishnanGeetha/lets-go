import { dayTexts } from "@/components/trip-texts";
import { PlanBButton } from "@/components/plan-b/plan-b-button";
import type { TripRole } from "@/lib/tripTabs";
import { planBButtonState } from "@/lib/planB/availability";
import type { Trip } from "@/shared/trip";

type Props = {
  role: TripRole;
  trip: Trip;
  today: string;
  /** The day this page shows. */
  date: string;
};

/**
 * The owner's "Change of plan?" button (REQ-2.1, 3.1): is fixed at the bottom of the screen (above
 * the phone tab bar), also on a short or empty day (B-28). Enabled only on a trip day; otherwise disabled with the reason. The share
 * link never shows it.
 */
export function DayActions({ role, trip, today, date }: Props) {
  if (role !== "owner") return null;
  const state = planBButtonState(trip, today, date);
  if (state.kind === "hidden") return null;
  return (
    <div
      data-plan-b-actions
      className="pointer-events-none fixed inset-x-0 bottom-20 z-10 flex flex-col items-center gap-2 px-5 md:bottom-4 [&>*]:pointer-events-auto"
    >
      {state.kind === "enabled" ? (
        <PlanBButton />
      ) : (
        <>
          <button
            type="button"
            disabled
            aria-describedby="something-changed-hint"
            className="min-h-11 rounded-full border border-white/70 bg-white/20 px-8 font-semibold text-white/80"
          >
            {dayTexts.changeOfPlan}
          </button>
          <span
            id="something-changed-hint"
            className="text-center text-sm font-medium text-white drop-shadow-md"
          >
            {state.message}
          </span>
        </>
      )}
    </div>
  );
}
