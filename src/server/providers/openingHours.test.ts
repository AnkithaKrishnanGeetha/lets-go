import { describe, expect, it } from "vitest";
import { openingHoursForDay } from "./openingHours";

// 2026-06-14 is a Sunday (Google day 0).
const SUNDAY = "2026-06-14";
const p = (day: number, oh: number, om: number, ch?: number, cm?: number) => ({
  open: { day, hour: oh, minute: om },
  ...(ch === undefined ? {} : { close: { day, hour: ch, minute: cm ?? 0 } }),
});

describe("openingHoursForDay", () => {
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
    expect(openingHoursForDay([], SUNDAY, "11:00")).toBeNull();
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

  it("an always-open place (one Sunday 00:00 period, no close) is open on every weekday", () => {
    const always = [p(0, 0, 0)];
    for (const day of ["2026-06-14", "2026-06-15", "2026-06-20"]) {
      expect(openingHoursForDay(always, day, "11:00")).toEqual({
        opensAt: "00:00",
        closesAt: "00:00",
      });
    }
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
