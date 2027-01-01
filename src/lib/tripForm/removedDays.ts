import { dayNumber } from "@/shared/common";
import { formMessages } from "./messages";

/**
 * Edit trip (REQ-1.6): how many activities sit on days that the new start and end dates no longer
 * cover, for example the activities on 16 and 17 June when a 13–17 June trip is shortened to end
 * on the 15th. The edit screen asks "Continue?" before saving when this is more than 0.
 *
 * Counts 0 when a date is missing, not a real date, or the end is before the start: the form's own
 * validation reports those problems. Activities without a (real) day are not on any day, so they
 * never count. Uses `dayNumber`, the same date maths as `tripDays` and `tripSchema`.
 */
export function countActivitiesOnRemovedDays(
  activities: { day: string }[],
  startDate: string,
  endDate: string,
): number {
  return activities.filter((activity) =>
    isOnRemovedDay(activity.day, startDate, endDate),
  ).length;
}

/**
 * True when `day` is a real date outside the trip dates. False when a trip date is missing, not
 * a real date, or the end is before the start, and for a day that is not a real date.
 */
export function isOnRemovedDay(
  day: string,
  startDate: string,
  endDate: string,
): boolean {
  const start = dayNumber(startDate);
  const end = dayNumber(endDate);
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return false;
  const value = dayNumber(day);
  return value < start || value > end;
}

/** The question shown before saving, for example "2 activities on removed days will be deleted. Continue?". */
export function removedDaysWarning(count: number): string {
  return formMessages.removedDays(count);
}
