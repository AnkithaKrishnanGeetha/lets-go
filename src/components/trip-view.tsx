import Link from "next/link";
import { photoText } from "@/components/card-style";
import { DayCard } from "@/components/day-card";
import { TripSummary } from "@/components/trip-summary";
import { dayCards } from "@/lib/tripOverview";
import { dayPath, editTripPath } from "@/lib/tripLinks";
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
 * "Edit trip" (REQ-1.6) is offered until the trip has ended.
 */
export function TripView({ data, token, role, today }: Props) {
  const { trip } = data;
  const todayInfo = todayState(trip.startDate, trip.endDate, today);
  const cards = dayCards(trip, today);
  // Dates are YYYY-MM-DD, so comparing them as text is correct. The last day is still editable.
  const editable = today <= trip.endDate;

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
          {editable && (
            <Link
              href={editTripPath(token)}
              className="inline-flex min-h-11 items-center rounded-full border border-white/70 bg-white/20 px-6 font-semibold text-white hover:bg-white/30"
            >
              Edit trip
            </Link>
          )}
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
