import type { ActivityDay } from "@/shared/systemApi";

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/** "25 Dec" for "2026-12-25" (the day is already a UTC date, so no time zone is involved). */
export function dayLabel(day: string): string {
  const [, month, date] = day.split("-").map(Number);
  return `${date} ${MONTHS[month - 1]}`;
}

function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** What a screen reader says for one day, e.g. "25 Dec: 2 trips saved, 1 Plan B request". */
export function dayDescription(day: ActivityDay): string {
  return `${dayLabel(day.day)}: ${plural(day.tripsSaved, "trip saved", "trips saved")}, ${plural(day.planBRequests, "Plan B request", "Plan B requests")}`;
}

/** Bar height in percent of the busiest day; 0 when there was no activity at all. */
export function barHeight(value: number, max: number): number {
  return max === 0 ? 0 : Math.round((value / max) * 100);
}

/**
 * Bar graph of the last 14 days (REQ-5.2): trips saved and Plan B requests per day, as plain CSS
 * bars (no chart library). Heights are relative to the busiest day.
 */
export function ActivityChart({ activity }: { activity: ActivityDay[] }) {
  const max = Math.max(
    0,
    ...activity.map((d) => Math.max(d.tripsSaved, d.planBRequests)),
  );
  return (
    <figure className="flex flex-col gap-3">
      <figcaption className="text-sm font-semibold">
        Activity per day (last 14 days, UTC)
      </figcaption>
      {max === 0 && <p className="text-sm text-neutral-600">No activity yet</p>}
      <ol className="flex h-32 items-end gap-1" aria-label="Activity per day">
        {activity.map((day) => (
          <li
            key={day.day}
            className="flex h-full flex-1 flex-col items-center justify-end"
            aria-label={dayDescription(day)}
            data-testid="activity-day"
          >
            <div className="flex h-full w-full items-end justify-center gap-0.5">
              <span
                className="w-1/2 max-w-3 rounded-t bg-teal-600"
                style={{ height: `${barHeight(day.tripsSaved, max)}%` }}
                aria-hidden="true"
              />
              <span
                className="w-1/2 max-w-3 rounded-t bg-amber-500"
                style={{ height: `${barHeight(day.planBRequests, max)}%` }}
                aria-hidden="true"
              />
            </div>
          </li>
        ))}
      </ol>
      <div
        className="flex justify-between text-xs text-neutral-600"
        aria-hidden="true"
      >
        <span>{activity.length > 0 ? dayLabel(activity[0].day) : ""}</span>
        <span>
          {activity.length > 0
            ? dayLabel(activity[activity.length - 1].day)
            : ""}
        </span>
      </div>
      <div className="flex gap-4 text-xs" aria-hidden="true">
        <span className="flex items-center gap-1">
          <span className="size-3 rounded-sm bg-teal-600" /> Trips saved
        </span>
        <span className="flex items-center gap-1">
          <span className="size-3 rounded-sm bg-amber-500" /> Plan B requests
        </span>
      </div>
    </figure>
  );
}
