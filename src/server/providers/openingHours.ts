import "server-only";
import { dayNumber } from "@/shared/common";
import type { Candidate } from "@/shared/candidate";

export type GooglePeriod = {
  open?: { day: number; hour: number; minute: number };
  close?: { day: number; hour: number; minute: number };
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

/**
 * Opening hours for one day, in the shape of `Candidate.openingHoursToday`.
 * - No hours at all from Google -> null (unknown).
 * - Hours exist but none for this weekday -> "closed" (the caller drops the place).
 * - Several periods that day (e.g. lunch break): the first one that has not ended yet at `nowTime`, else the last.
 * - An open period without a close time means open 24 hours.
 */
export function openingHoursForDay(
  periods: GooglePeriod[] | undefined,
  day: string,
  nowTime: string,
): Candidate["openingHoursToday"] | "closed" {
  if (!periods || periods.length === 0) return null;
  // Google describes "always open" as ONE period starting Sunday 00:00 and no close time. It applies to every day.
  const first = periods[0];
  if (
    periods.length === 1 &&
    first.open?.day === 0 &&
    first.open.hour === 0 &&
    first.open.minute === 0 &&
    !first.close
  ) {
    return { opensAt: "00:00", closesAt: "00:00" };
  }
  const weekday = weekdayOf(day);
  const yesterday = (weekday + 6) % 7;
  const today = periods.filter((p) => p.open && p.open.day === weekday);
  // A period that started yesterday and ends after midnight is still open this morning.
  const carriedOver = periods.filter(
    (p) =>
      p.open &&
      p.open.day === yesterday &&
      p.close?.day === weekday &&
      // Closing exactly at midnight leaves nothing for today.
      p.close.hour * 60 + p.close.minute > 0,
  );
  if (today.length === 0 && carriedOver.length === 0) return "closed";

  const windows = today.map((period) => {
    const open = period.open!;
    if (!period.close) return { opensAt: "00:00", closesAt: "00:00" };
    return { opensAt: clock(open), closesAt: clock(period.close) };
  });
  for (const period of carriedOver) {
    windows.push({ opensAt: "00:00", closesAt: clock(period.close!) });
  }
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
