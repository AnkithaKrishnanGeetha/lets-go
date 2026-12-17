import "server-only";
import type { Option, CheckResult } from "@/shared/option";
import { toMinutes } from "./time";

const MINIMUM_OPEN_MINUTES = 60;
const MINUTES_PER_DAY = 24 * 60;

/**
 * Open at arrival and for at least 60 more minutes (REQ-2.4, check 1).
 * Unknown opening hours give "unknown": the option is still shown with a warning.
 * - Equal opening and closing times (e.g. 00:00-00:00) mean open all day.
 * - A closing time before the opening time means it closes after midnight. Arrival
 *   times past midnight (above 24:00) and arrivals in the early hours that still fall
 *   into yesterday's late opening period are both covered.
 */
export function checkOpen(
  openingHoursToday: Option["openingHoursToday"],
  arrivalMinutes: number,
): CheckResult {
  if (openingHoursToday === null) return "unknown";
  const opensAt = toMinutes(openingHoursToday.opensAt);
  let closesAt = toMinutes(openingHoursToday.closesAt);
  if (closesAt === opensAt) return "passed";
  if (closesAt < opensAt) closesAt += MINUTES_PER_DAY;

  const windows = [
    [opensAt, closesAt],
    [opensAt - MINUTES_PER_DAY, closesAt - MINUTES_PER_DAY],
  ];
  const isOpen = windows.some(
    ([opens, closes]) =>
      arrivalMinutes >= opens &&
      arrivalMinutes + MINIMUM_OPEN_MINUTES <= closes,
  );
  return isOpen ? "passed" : "failed";
}
