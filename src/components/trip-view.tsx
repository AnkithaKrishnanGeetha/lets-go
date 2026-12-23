import Link from "next/link";
import { photoText } from "@/components/card-style";
import { DayCard } from "@/components/day-card";
import { TripSummary } from "@/components/trip-summary";
import { dayCards } from "@/lib/tripOverview";
import { dayPath } from "@/lib/tripLinks";
import { todayState, type TripRole } from "@/lib/tripTabs";
import type { GetTripResponse } from "@/shared/tripApi";

type Props = {
  data: GetTripResponse;
  token: string;
  role: TripRole;
  /** The device's local date (YYYY-MM-DD). */
  today: string;
};

/**
 * The trip overview (REQ-1.5): summary, buttons (owner only) and one card per day.
 * "Edit trip" is a development stub until REQ-1.6 is built (CLAUDE.md 15.4).
 */
export function TripView({ data, token, role, today }: Props) {
  const { trip } = data;
  const todayInfo = todayState(trip.startDate, trip.endDate, today);
  const cards = dayCards(trip, today);

  return (
    <div className="flex flex-col gap-6">
      <TripSummary data={data} />

      {role === "owner" && (
        <div className="flex flex-wrap items-center gap-3">
          {todayInfo.kind === "open" && (
            <Link
              href={dayPath(token, todayInfo.date)}
              className="inline-flex min-h-11 items-center rounded-full bg-teal-700 px-6 font-medium text-white hover:bg-teal-600"
            >
              Open today
            </Link>
          )}
          <button
            type="button"
            disabled
            aria-describedby="edit-trip-hint"
            className="min-h-11 rounded-full border border-white/70 bg-white/20 px-6 font-semibold text-white/80"
          >
            Edit trip
          </button>
          <span id="edit-trip-hint" className={`text-sm ${photoText}`}>
            Coming soon
          </span>
        </div>
      )}

      <section aria-labelledby="days-heading">
        <h2 id="days-heading" className={`mb-3 text-lg font-bold ${photoText}`}>
          Your days
        </h2>
        <ul className="flex flex-col gap-3">
          {cards.map((card) => (
            <DayCard key={card.date} token={token} card={card} />
          ))}
        </ul>
      </section>
    </div>
  );
}
