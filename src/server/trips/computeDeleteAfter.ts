import "server-only";
import { dayNumber } from "@/shared/common";

const DAY_MS = 86_400_000;

function format(ms: number): string {
  const date = new Date(ms);
  // Years after 9999 would print as "+010000-..." which is not a date we can store.
  if (date.getUTCFullYear() > 9999) {
    throw new Error("The deletion date would be after the year 9999");
  }
  return date.toISOString().slice(0, 10);
}

/**
 * The date after which a trip is deleted (REQ-4.4):
 * - automatic deletion on: trip end date + 30 days
 * - off (default): trip end date + 3 months, the longest we keep anything.
 * Three months are calendar months; if the target month is shorter, the last day of
 * that month is used (30 Nov + 3 months = 28 Feb, or 29 Feb in a leap year).
 */
export function computeDeleteAfter(
  endDate: string,
  autoDeleteAfterTrip: boolean,
): string {
  const endMs = dayNumber(endDate) * DAY_MS;
  if (Number.isNaN(endMs)) throw new Error("endDate is not a valid date");

  if (autoDeleteAfterTrip) return format(endMs + 30 * DAY_MS);

  const end = new Date(endMs);
  // Day 0 of the month after the target month is the last day of the target month.
  const lastDayOfTarget = new Date(
    Date.UTC(end.getUTCFullYear(), end.getUTCMonth() + 4, 0),
  ).getUTCDate();
  return format(
    Date.UTC(
      end.getUTCFullYear(),
      end.getUTCMonth() + 3,
      Math.min(end.getUTCDate(), lastDayOfTarget),
    ),
  );
}
