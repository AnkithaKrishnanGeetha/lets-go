import "server-only";
import { dayNumber } from "@/shared/common";
import type { Candidate } from "@/shared/candidate";

type GooglePoint = {
  day: number;
  hour: number;
  minute: number;
  date?: { year: number; month: number; day: number };
};

export type GooglePeriod = {
  open?: GooglePoint;
  close?: GooglePoint;
};

/** Google weekday numbers: 0 = Sunday. 1970-01-01 (day 0) was a Thursday. */
function weekdayOf(isoDate: string): number {
  return (dayNumber(isoDate) + 4) % 7;
}

function clock(point: { hour: number; minute: number }): string {
  const hour = String(point.hour % 24).padStart(2, "0");
  return `${hour}:${String(point.minute).padStart(2, "0")}`;
}

function minutesOf(time: string): number {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

function dateOf(point: GooglePoint): number | undefined {
  if (!point.date) return undefined;
  const { year, month, day } = point.date;
  return dayNumber(
    `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
  );
}

/**
 * Opening hours for one day, in the shape of `Candidate.openingHoursToday`.
 * - No hours at all from Google -> null (unknown).
 * - Hours exist but none for this weekday -> "closed" (the caller drops the place).
 * - Several periods that day (e.g. lunch break): the first one that has not ended yet at `nowTime`, else the last.
 * - Dated periods apply only to their actual dates, not the same weekday in another week.
 * - A single midnight open period without a close time means always open.
 */
export function openingHoursForDay(
  periods: GooglePeriod[] | undefined,
  day: string,
  nowTime: string,
): Candidate["openingHoursToday"] | "closed" {
  if (!periods) return null;
  if (periods.length === 0) return "closed";
  // The starting weekday is not fixed, including for always-open businesses.
  const first = periods[0];
  if (
    periods.length === 1 &&
    first.open?.hour === 0 &&
    first.open.minute === 0 &&
    !first.open.date &&
    !first.close
  ) {
    return { opensAt: "00:00", closesAt: "00:00" };
  }
  const weekday = weekdayOf(day);
  const requestedDay = dayNumber(day);
  const windows: NonNullable<Candidate["openingHoursToday"]>[] = [];
  for (const period of periods) {
    if (!period.open) continue;
    const open = period.open;
    const openDate = dateOf(open);
    const openDay =
      openDate === undefined
        ? -((weekday - open.day + 7) % 7)
        : openDate - requestedDay;
    const starts = openDay * 1440 + open.hour * 60 + open.minute;
    let ends: number;
    if (!period.close) {
      ends = Infinity;
    } else {
      const close = period.close;
      const closeDate = dateOf(close);
      const closeDay =
        closeDate === undefined
          ? openDay + ((close.day - open.day + 7) % 7)
          : closeDate - requestedDay;
      ends = closeDay * 1440 + close.hour * 60 + close.minute;
      if (closeDate === undefined && ends <= starts) ends += 1440;
    }
    if (starts >= 1440 || ends <= 0) continue;

    if (starts <= 0 && ends >= 1440) {
      // Open all day. One that closes within the first hour after midnight must not read as "open 24 h"
      // (an arrival at 23:30 would pass with less than 60 minutes left), so it ends at 23:59. That costs
      // nothing: the 22:00 deadline already turns away later arrivals.
      const closesSoonAfterMidnight = ends < 1440 + 60;
      windows.push({
        opensAt: "00:00",
        closesAt: closesSoonAfterMidnight ? "23:59" : "00:00",
      });
    } else {
      const closesAt = period.close ? clock(period.close) : "00:00";
      // The window holds one clock time per day. A period that runs past tonight and closes at or
      // after its own opening clock time (Sunday 09:00 -> Monday 09:00) would look like "open 24 h"
      // and pass arrivals before it opens. It is cut at midnight instead (cautious: a late arrival
      // may be turned down, an early one is never wrongly accepted). Normal overnight periods
      // (Sunday 18:00 -> Monday 02:00) keep their closing time.
      const runsPastMidnight = ends > 1440;
      const closeClock = minutesOf(closesAt);
      const cutAtMidnight =
        runsPastMidnight && closeClock >= Math.max(starts, 0);
      windows.push({
        opensAt: starts < 0 ? "00:00" : clock(open),
        closesAt: cutAtMidnight ? "00:00" : closesAt,
      });
    }
  }
  if (windows.length === 0) return "closed";
  windows.sort((a, b) => minutesOf(a.opensAt) - minutesOf(b.opensAt));

  const now = minutesOf(nowTime);
  const notEnded = windows.find((w) => {
    const opens = minutesOf(w.opensAt);
    let closes = minutesOf(w.closesAt);
    if (closes <= opens) closes += 24 * 60;
    return closes > now;
  });
  return notEnded ?? windows[windows.length - 1];
}
