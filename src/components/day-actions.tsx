import { dayTexts } from "@/components/trip-texts";
import { PlanBEntry } from "@/components/plan-b/plan-b-entry";
import type { TripRole } from "@/lib/tripTabs";
import { planBAvailability } from "@/lib/planB/availability";
import type { Trip } from "@/shared/trip";

type Props = { role: TripRole; token: string; trip: Trip; today: string };

/**
 * The owner's "Something changed?" button (REQ-2.1, 3.1): stays at the bottom of the screen (above
 * the phone tab bar). Enabled only on a trip day; otherwise disabled with the reason. The share
 * link never shows it.
 */
export function DayActions({ role, token, trip, today }: Props) {
  if (role !== "owner") return null;
  const availability = planBAvailability(trip, today);
  return (
    <div
      data-plan-b-actions
      className="sticky bottom-20 z-10 flex flex-wrap items-center gap-3 md:bottom-4"
    >
      {availability.enabled ? (
        <PlanBEntry token={token} trip={trip} today={today} />
      ) : (
        <>
          <button
            type="button"
            disabled
            aria-describedby="something-changed-hint"
            className="min-h-11 rounded-full border border-white/30 bg-[#0a1a30]/80 px-6 font-medium text-white/60"
          >
            {dayTexts.somethingChanged}
          </button>
          <span
            id="something-changed-hint"
            className="rounded-lg bg-[#0a1a30]/80 px-2 py-1 text-sm text-white/80"
          >
            {availability.message}
          </span>
        </>
      )}
    </div>
  );
}
