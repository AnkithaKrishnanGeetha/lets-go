import Link from "next/link";
import { cardStyle } from "@/components/card-style";
import { dayPath } from "@/lib/tripLinks";
import {
  describeActivityCount,
  type DayCard as DayCardData,
} from "@/lib/tripOverview";

/** One day of the trip (REQ-1.5): the whole card is a link to that day's daily view. */
export function DayCard({ token, card }: { token: string; card: DayCardData }) {
  return (
    <li>
      <Link
        href={dayPath(token, card.date)}
        aria-current={card.isToday ? "date" : undefined}
        data-today={card.isToday ? "" : undefined}
        className={`block min-h-11 p-4 hover:bg-white/75 focus-visible:ring-2 focus-visible:ring-teal-700 ${cardStyle} ${
          card.isToday ? "border-teal-700 ring-2 ring-teal-700" : ""
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-semibold">{card.heading}</h3>
          {card.isToday && (
            <span className="rounded-full bg-teal-700 px-2 py-0.5 text-xs font-bold text-white">
              Today
            </span>
          )}
        </div>
        <p className="mt-2 font-medium text-neutral-800">
          {describeActivityCount(card.activityCount)}
        </p>
      </Link>
    </li>
  );
}
