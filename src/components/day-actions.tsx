import { dayTexts } from "@/components/trip-texts";
import type { TripRole } from "@/lib/tripTabs";

/**
 * The owner's "Something changed?" button (REQ-3.1). A disabled development stub until Plan B is
 * built (task 11, CLAUDE.md 15.4); the share link never shows it.
 */
export function DayActions({ role }: { role: TripRole }) {
  if (role !== "owner") return null;
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        disabled
        aria-describedby="something-changed-hint"
        className="min-h-11 rounded-full border border-white/30 px-6 font-medium text-white/60"
      >
        {dayTexts.somethingChanged}
      </button>
      <span id="something-changed-hint" className="text-sm text-white/70">
        {dayTexts.comingSoon}
      </span>
    </div>
  );
}
