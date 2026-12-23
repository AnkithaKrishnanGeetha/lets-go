import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { dayPath } from "@/lib/tripLinks";
import { formatDayHeading } from "@/lib/tripOverview";
import { formatDayMonth } from "@/lib/tripTabs";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** "Mon 21 December": the label of the neighbouring day buttons. */
function shortDate(isoDate: string): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  const weekday =
    WEEKDAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()];
  return `${weekday} ${formatDayMonth(isoDate)}`;
}

type Props = {
  token: string;
  destination: string;
  date: string;
  dayIndex: number;
  isToday: boolean;
  previous: string | null;
  next: string | null;
};

const buttonClasses =
  "inline-flex min-h-11 items-center gap-1 rounded-full border border-white/70 bg-white/20 px-4 text-sm font-semibold text-white hover:bg-white/30 focus-visible:ring-2 focus-visible:ring-teal-300";

/** Heading of the daily view (REQ-3.1): day and date, destination, Previous and Next. */
export function DayHeader({
  token,
  destination,
  date,
  dayIndex,
  isToday,
  previous,
  next,
}: Props) {
  return (
    <header className="flex flex-col gap-4">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold drop-shadow-md">
            {formatDayHeading(date, dayIndex)}
          </h1>
          {isToday && (
            <span className="rounded-full bg-teal-300 px-2 py-0.5 text-xs font-bold text-black">
              Today
            </span>
          )}
        </div>
        <p className="mt-1 text-base font-semibold text-white drop-shadow-md">
          {destination}
        </p>
      </div>
      <nav
        aria-label="Days"
        className="flex items-center justify-between gap-3"
      >
        {previous ? (
          <Link href={dayPath(token, previous)} className={buttonClasses}>
            <ChevronLeft aria-hidden className="size-4" />
            {shortDate(previous)}
          </Link>
        ) : (
          <span />
        )}
        {next ? (
          <Link href={dayPath(token, next)} className={buttonClasses}>
            {shortDate(next)}
            <ChevronRight aria-hidden className="size-4" />
          </Link>
        ) : (
          <span />
        )}
      </nav>
    </header>
  );
}
