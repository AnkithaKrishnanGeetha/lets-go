import { DayTimeline } from "@/components/day-timeline";
import { dayTexts } from "@/components/trip-texts";

/** The day's activities, or "No plans yet. Need ideas?" when there are none (REQ-3.1). */
export function DayActivities(props: Parameters<typeof DayTimeline>[0]) {
  if (props.activities.length === 0) {
    return (
      <p className="text-lg font-semibold text-white drop-shadow-md">
        {dayTexts.noPlans}
      </p>
    );
  }
  return <DayTimeline {...props} />;
}
