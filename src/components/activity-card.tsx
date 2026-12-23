import { House, MapPin, TreePine } from "lucide-react";
import type { ReactNode } from "react";
import { cardStyle } from "@/components/card-style";
import { PlanBBadge } from "@/components/plan-b-badge";
import { RainLikelyBadge } from "@/components/rain-likely-badge";
import { showPlaceName } from "@/lib/dayView";
import type { Activity } from "@/shared/activity";

type Props = {
  activity: Activity;
  rainLikely: boolean;
  /** Empty for now: a place photo goes here in a later release (plan follow-up F21). */
  thumbnail?: ReactNode;
  /** Empty for now: opening hours and "walk to next" go here later (plan follow-up F21). */
  details?: ReactNode;
};

/** One activity on the daily view (REQ-3.1): name, Indoor/Outdoor, place, badges. */
export function ActivityCard({
  activity,
  rainLikely,
  thumbnail,
  details,
}: Props) {
  return (
    <div className={`flex gap-3 p-4 ${cardStyle}`}>
      {thumbnail}
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <h3 className="text-base font-bold text-neutral-900">
          {activity.name}
          {activity.isPlanB && <PlanBBadge />}
        </h3>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-medium text-neutral-800">
          {activity.type !== "unknown" && (
            <p className="flex items-center gap-1.5">
              {activity.type === "outdoor" ? (
                <TreePine aria-hidden className="size-4" />
              ) : (
                <House aria-hidden className="size-4" />
              )}
              {activity.type === "outdoor" ? "Outdoor" : "Indoor"}
            </p>
          )}
          {activity.place && showPlaceName(activity) && (
            <p className="flex min-w-0 items-center gap-1.5">
              <MapPin aria-hidden className="size-4 shrink-0" />
              <span className="min-w-0 break-words">{activity.place.name}</span>
            </p>
          )}
        </div>
        {details}
        {rainLikely && (
          <div>
            <RainLikelyBadge activity={activity} />
          </div>
        )}
      </div>
    </div>
  );
}
