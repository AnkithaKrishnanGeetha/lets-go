import { describe, expect, it } from "vitest";
import { openingHoursForDay } from "./openingHours";

// 2026-06-14 is a Sunday (Google day 0).
const SUNDAY = "2026-06-14";
const p = (day: number, oh: number, om: number, ch?: number, cm?: number) => ({
  open: { day, hour: oh, minute: om },
  ...(ch === undefined ? {} : { close: { day, hour: ch, minute: cm ?? 0 } }),
});

describe("openingHoursForDay", () => {
  it("open all day but closing within the first hour after midnight does not read as open 24 h", () => {
    // Monday 00:00 -> Tuesday 00:30, asked on Monday: open all day, closes 00:30 tomorrow.
    const lateClose = [
      {
        open: { day: 1, hour: 0, minute: 0 },
        close: { day: 2, hour: 0, minute: 30 },
      },
    ];
    expect(openingHoursForDay(lateClose, "2026-06-15", "12:00")).toEqual({
      opensAt: "00:00",
      closesAt: "23:59",
    });
    // Closing later than that is plain "open all day".
    const muchLater = [
      {
        open: { day: 1, hour: 0, minute: 0 },
        close: { day: 2, hour: 3, minute: 0 },
      },
    ];
    expect(openingHoursForDay(muchLater, "2026-06-15", "12:00")).toEqual({
      opensAt: "00:00",
      closesAt: "00:00",
    });
  });

  it("a period of 24 hours or more that starts today is not mapped to 'open all day' (Sunday 09:00 -> Monday 09:00)", () => {
    const long = [
      {
        open: { day: 0, hour: 9, minute: 0 },
        close: { day: 1, hour: 9, minute: 0 },
      },
    ];
    // Cut at midnight, so an arrival at 08:05 is before the opening time and not "09:00-09:00 = 24 h".
    expect(openingHoursForDay(long, SUNDAY, "08:00")).toEqual({
      opensAt: "09:00",
      closesAt: "00:00",
    });
    // A normal overnight period keeps its real closing time.
    const overnight = [
      {
        open: { day: 0, hour: 18, minute: 0 },
        close: { day: 1, hour: 2, minute: 0 },
      },
    ];
    expect(openingHoursForDay(overnight, SUNDAY, "17:00")).toEqual({
      opensAt: "18:00",
      closesAt: "02:00",
    });
    // Monday: the long period is still running until 09:00 (opened yesterday).
    expect(openingHoursForDay(long, "2026-06-15", "08:00")).toEqual({
      opensAt: "00:00",
      closesAt: "09:00",
    });
    // A multi-day period (Friday 18:00 -> Monday 06:00): Saturday is open all day.
    const weekend = [
      {
        open: { day: 5, hour: 18, minute: 0 },
        close: { day: 1, hour: 6, minute: 0 },
      },
    ];
    expect(openingHoursForDay(weekend, "2026-06-13", "12:00")).toEqual({
      opensAt: "00:00",
      closesAt: "00:00",
    });
    // Friday: not before 18:00 (the closing clock time 06:00 is later than tonight's midnight, which is fine).
    expect(openingHoursForDay(weekend, "2026-06-12", "12:00")).toEqual({
      opensAt: "18:00",
      closesAt: "06:00",
    });
  });

  it("returns today's window for the right weekday", () => {
    const periods = [p(0, 9, 0, 18, 30), p(1, 8, 0, 12, 0)];
    expect(openingHoursForDay(periods, SUNDAY, "11:00")).toEqual({
      opensAt: "09:00",
      closesAt: "18:30",
    });
    expect(openingHoursForDay(periods, "2026-06-15", "09:00")).toEqual({
      opensAt: "08:00",
      closesAt: "12:00",
    });
  });

  it("returns null (unknown) when Google gives no hours", () => {
    expect(openingHoursForDay(undefined, SUNDAY, "11:00")).toBeNull();
  });

  it("returns closed for an explicitly empty schedule", () => {
    expect(openingHoursForDay([], SUNDAY, "11:00")).toBe("closed");
  });

  it("returns closed when there are hours but none for today", () => {
    expect(openingHoursForDay([p(1, 9, 0, 17, 0)], SUNDAY, "11:00")).toBe(
      "closed",
    );
  });

  it("treats an open period without a close time as open 24 hours", () => {
    expect(openingHoursForDay([p(0, 0, 0)], SUNDAY, "11:00")).toEqual({
      opensAt: "00:00",
      closesAt: "00:00",
    });
  });

  it("an always-open place can start on any weekday and is open every day", () => {
    for (let startDay = 0; startDay < 7; startDay++) {
      for (let day = 14; day <= 20; day++) {
        expect(
          openingHoursForDay([p(startDay, 0, 0)], `2026-06-${day}`, "11:00"),
        ).toEqual({
          opensAt: "00:00",
          closesAt: "00:00",
        });
      }
    }
  });

  it("uses actual dates rather than repeating current hours in another week", () => {
    const dated = {
      open: {
        day: 0,
        hour: 9,
        minute: 0,
        date: { year: 2026, month: 6, day: 21 },
      },
      close: {
        day: 0,
        hour: 18,
        minute: 0,
        date: { year: 2026, month: 6, day: 21 },
      },
    };
    expect(openingHoursForDay([dated], SUNDAY, "11:00")).toBe("closed");
    expect(openingHoursForDay([dated], "2026-06-21", "11:00")).toEqual({
      opensAt: "09:00",
      closesAt: "18:00",
    });
  });

  it("maps a truncated multi-day current period as open all day within its dates", () => {
    const period = {
      open: {
        day: 0,
        hour: 0,
        minute: 0,
        date: { year: 2026, month: 6, day: 14 },
      },
      close: {
        day: 6,
        hour: 23,
        minute: 59,
        date: { year: 2026, month: 6, day: 20 },
      },
    };
    expect(openingHoursForDay([period], "2026-06-15", "11:00")).toEqual({
      opensAt: "00:00",
      closesAt: "00:00",
    });
    expect(openingHoursForDay([period], "2026-06-21", "11:00")).toBe("closed");
  });

  it("a place that opened yesterday and closes after midnight is open early this morning", () => {
    // Monday 18:00 -> Tuesday 02:00; 2026-12-22 is a Tuesday.
    const overnight = {
      open: { day: 1, hour: 18, minute: 0 },
      close: { day: 2, hour: 2, minute: 0 },
    };
    expect(openingHoursForDay([overnight], "2026-12-22", "00:30")).toEqual({
      opensAt: "00:00",
      closesAt: "02:00",
    });
    // With its own evening period on Tuesday too: the carried-over morning window is used until it ends.
    const tuesday = p(2, 18, 0, 23, 0);
    expect(
      openingHoursForDay([overnight, tuesday], "2026-12-22", "00:30"),
    ).toEqual({
      opensAt: "00:00",
      closesAt: "02:00",
    });
    expect(
      openingHoursForDay([overnight, tuesday], "2026-12-22", "10:00"),
    ).toEqual({
      opensAt: "18:00",
      closesAt: "23:00",
    });
    // Not carried over on a day it did not run into.
    expect(openingHoursForDay([overnight], "2026-12-23", "00:30")).toBe(
      "closed",
    );
  });

  it("a place that closes exactly at midnight is not open 24 hours the next day (real Google data, Café Extrablatt)", () => {
    const week = [
      {
        open: { day: 0, hour: 9, minute: 0 },
        close: { day: 1, hour: 0, minute: 0 },
      },
      {
        open: { day: 1, hour: 8, minute: 0 },
        close: { day: 2, hour: 0, minute: 0 },
      },
      {
        open: { day: 6, hour: 8, minute: 0 },
        close: { day: 0, hour: 0, minute: 0 },
      },
    ];
    // 2026-06-14 is a Sunday: Saturday's period ended at midnight, Sunday opens at 09:00.
    for (const time of ["00:30", "11:30"]) {
      expect(openingHoursForDay(week, "2026-06-14", time)).toEqual({
        opensAt: "09:00",
        closesAt: "00:00",
      });
    }
  });

  it("keeps a period that closes after midnight", () => {
    const night = {
      open: { day: 0, hour: 18, minute: 0 },
      close: { day: 1, hour: 2, minute: 0 },
    };
    expect(openingHoursForDay([night], SUNDAY, "20:00")).toEqual({
      opensAt: "18:00",
      closesAt: "02:00",
    });
  });

  it("with a lunch break, picks the first period that has not ended yet", () => {
    const periods = [p(0, 9, 0, 12, 0), p(0, 14, 0, 18, 0)];
    expect(openingHoursForDay(periods, SUNDAY, "10:00")).toMatchObject({
      closesAt: "12:00",
    });
    expect(openingHoursForDay(periods, SUNDAY, "12:30")).toMatchObject({
      opensAt: "14:00",
    });
    expect(openingHoursForDay(periods, SUNDAY, "19:00")).toMatchObject({
      closesAt: "18:00",
    });
  });
});
