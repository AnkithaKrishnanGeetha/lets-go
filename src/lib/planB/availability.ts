import type { Trip } from "@/shared/trip";
import { formatDayMonth } from "@/lib/tripTabs";

/** The first and last day of a trip, as the Plan B code needs them. */
export type TripDates = Pick<Trip, "startDate" | "endDate">;

export type PlanBAvailability =
  { enabled: true } | { enabled: false; message: string };

/** "14 June", "14–17 June" or "30 June – 2 July": the trip days as the hint writes them. */
function tripDays(startDate: string, endDate: string): string {
  if (startDate === endDate) return formatDayMonth(startDate);
  const sameMonth = startDate.slice(0, 7) === endDate.slice(0, 7);
  if (sameMonth) {
    return `${Number(startDate.slice(8))}–${formatDayMonth(endDate)}`;
  }
  return `${formatDayMonth(startDate)} – ${formatDayMonth(endDate)}`;
}

/**
 * Can Plan B be started? Only on a trip day (REQ-2.1, decision 37). `today` is the device's date
 * (limitation: follow-up F20). Dates are YYYY-MM-DD, so comparing them as text is correct.
 */
/** "Plan B works on your trip days (14–17 June). To change your dates, edit your trip." (REQ-2.1) */
export function tripDaysMessage(trip: TripDates): string {
  const single = trip.startDate === trip.endDate;
  const days = tripDays(trip.startDate, trip.endDate);
  return single
    ? `Plan B works on your trip day (${days}). To change your date, edit your trip.`
    : `Plan B works on your trip days (${days}). To change your dates, edit your trip.`;
}

export function planBAvailability(
  trip: TripDates,
  today: string,
): PlanBAvailability {
  if (today >= trip.startDate && today <= trip.endDate)
    return { enabled: true };
  return { enabled: false, message: tripDaysMessage(trip) };
}
