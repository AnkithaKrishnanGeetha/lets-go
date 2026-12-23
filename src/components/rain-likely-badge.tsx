"use client";

import { CloudRain } from "lucide-react";
import { usePlanBActions } from "@/components/plan-b/plan-b-provider";
import { dayTexts } from "@/components/trip-texts";
import type { Activity } from "@/shared/activity";

const pill =
  "inline-flex items-center gap-1.5 rounded-full bg-amber-200 px-3 py-1 text-sm font-semibold text-amber-950";

/**
 * Amber pill on an outdoor activity in an hour with 50 % or more chance of rain (REQ-3.2). On the
 * owner link, on today's activities, it is the "Plan B for rain" button (REQ-2.1, F23): one tap starts a
 * Rain Plan B for this activity. Elsewhere (share link) it stays the static "Rain likely".
 */
export function RainLikelyBadge({ activity }: { activity: Activity }) {
  const actions = usePlanBActions();
  // REQ-2.1: "an outdoor activity today". Other days keep the static pill: the server would
  // refuse a Plan B for an activity that is not on today's plan.
  if (!actions || activity.day !== actions.today) {
    return (
      <span className={pill}>
        <CloudRain aria-hidden className="size-4" />
        {dayTexts.rainLikely}
      </span>
    );
  }
  return (
    <button
      type="button"
      onClick={(event) => actions.startRain(activity, event.currentTarget)}
      className={`${pill} min-h-11 px-4 hover:bg-amber-300 focus-visible:ring-2 focus-visible:ring-teal-700`}
    >
      <CloudRain aria-hidden className="size-4" />
      {dayTexts.planBForRain}
    </button>
  );
}
