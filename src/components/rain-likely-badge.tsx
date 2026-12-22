import { CloudRain } from "lucide-react";
import { dayTexts } from "@/components/trip-texts";

/** Amber pill on an outdoor activity in an hour with 50 % or more chance of rain (REQ-3.2). */
export function RainLikelyBadge() {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-200 px-3 py-1 text-sm font-semibold text-amber-950">
      <CloudRain aria-hidden className="size-4" />
      {dayTexts.rainLikely}
    </span>
  );
}
