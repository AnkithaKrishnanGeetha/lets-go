import { dayNumber } from "@/shared/common";

const MAX_DAYS = 14;

/**
 * The dates from start to end, for the activity day choice. Empty when either date is missing or
 * not a real date, or the end is before the start. Capped at 14 (the longest trip).
 */
export function tripDays(startDate: string, endDate: string): string[] {
  const start = dayNumber(startDate);
  const end = dayNumber(endDate);
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return [];
  const days: string[] = [];
  for (let n = start; n <= end && days.length < MAX_DAYS; n++) {
    days.push(new Date(n * 86_400_000).toISOString().slice(0, 10));
  }
  return days;
}
