import Link from "next/link";
import { PlanBBadge } from "@/components/plan-b-badge";
import { dayPath } from "@/lib/tripLinks";
import { NO_TIME_LABEL, type DayCard as DayCardData } from "@/lib/tripOverview";

/** One day of the trip (REQ-1.5): the whole card is a link to that day's daily view. */
export function DayCard({ token, card }: { token: string; card: DayCardData }) {
  return (
    <li>
      <Link
        href={dayPath(token, card.date)}
        aria-current={card.isToday ? "date" : undefined}
        data-today={card.isToday ? "" : undefined}
        className={`block min-h-11 rounded-2xl border p-4 backdrop-blur hover:bg-white/15 focus-visible:ring-2 focus-visible:ring-teal-300 ${
          card.isToday
            ? "border-teal-300 bg-teal-300/15"
            : "border-white/10 bg-white/10"
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-semibold">{card.heading}</h3>
          {card.isToday && (
            <span className="rounded-full bg-teal-300 px-2 py-0.5 text-xs font-bold text-black">
              Today
            </span>
          )}
        </div>
        {card.activities.length === 0 ? (
          <p className="mt-2 text-white/80">No plans yet</p>
        ) : (
          <ul className="mt-2 flex flex-col gap-1">
            {card.activities.map((activity, index) => (
              <li key={index} className="flex gap-3">
                <span className="w-24 shrink-0 text-white/70">
                  {activity.time ?? NO_TIME_LABEL}
                </span>
                <span>
                  {activity.name}
                  {activity.isPlanB && <PlanBBadge />}
                </span>
              </li>
            ))}
          </ul>
        )}
        {card.moreCount > 0 && (
          <p className="mt-2 text-sm text-white/80">+{card.moreCount} more</p>
        )}
      </Link>
    </li>
  );
}
