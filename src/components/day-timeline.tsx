import { ActivityCard } from "@/components/activity-card";
import { isRainLikely, nowMarkerIndex } from "@/lib/dayView";
import { NO_TIME_LABEL } from "@/lib/tripOverview";
import type { Activity } from "@/shared/activity";
import type { GetWeatherResponse } from "@/shared/weatherApi";

type Props = {
  /** Already in display order (orderActivities). */
  activities: Activity[];
  weather: GetWeatherResponse | null;
  /** The device time ("HH:MM") on today's day, otherwise null (no marker). */
  now: string | null;
};

const row = "grid grid-cols-[4.5rem_1rem_1fr] items-start gap-x-3";

function NowMarker({ now }: { now: string }) {
  return (
    <li data-now-marker className={row}>
      <span className="col-span-3 w-fit rounded-full bg-[#0a1a30] px-3 py-1 text-sm font-bold">
        Now {now}
      </span>
    </li>
  );
}

/** The day's activities as a timeline: time, dot and line, card. "Now" sits between the cards. */
export function DayTimeline({ activities, weather, now }: Props) {
  const markerAt = now === null ? -1 : nowMarkerIndex(activities, now);
  const items = activities.flatMap((activity, index) => {
    const entries = [];
    if (index === markerAt && now !== null) {
      entries.push(<NowMarker key="now" now={now} />);
    }
    entries.push(
      <li key={index} className={`${row} pb-4`}>
        <span className="pt-4 text-right text-sm font-bold text-white drop-shadow-md">
          {activity.time ?? NO_TIME_LABEL}
        </span>
        <span aria-hidden className="relative flex h-full justify-center pt-5">
          <span className="z-10 size-3 rounded-full border-2 border-teal-300 bg-[#0a1a30]" />
          <span className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-white/70" />
        </span>
        <ActivityCard
          activity={activity}
          rainLikely={isRainLikely(activity, weather)}
        />
      </li>,
    );
    return entries;
  });
  if (now !== null && markerAt === activities.length) {
    items.push(<NowMarker key="now" now={now} />);
  }
  return <ul className="flex flex-col">{items}</ul>;
}
