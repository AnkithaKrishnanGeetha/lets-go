export const pastDatesWarning = "These dates are in the past";

import { dayNumber } from "@/shared/common";

export const MAX_DAYS_IN_PAST = 14;

/** Today as YYYY-MM-DD in the browser's own time zone. */
export function todayIso(now: Date = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

/** True when the start date is a real date before today (a warning only; saving stays allowed). */
export function startsInThePast(startDate: string, today: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(startDate) && startDate < today;
}

/** True when the start date is more than 14 days before today (the form refuses it). */
export function startsTooFarInThePast(
  startDate: string,
  today: string,
): boolean {
  const start = dayNumber(startDate);
  if (Number.isNaN(start)) return false;
  return dayNumber(today) - start > MAX_DAYS_IN_PAST;
}
