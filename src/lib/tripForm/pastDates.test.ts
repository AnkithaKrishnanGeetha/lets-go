import { describe, expect, it } from "vitest";
import { startsInThePast, startsTooFarInThePast, todayIso } from "./pastDates";

describe("startsInThePast (warning only)", () => {
  it("is true for a day before today", () => {
    expect(startsInThePast("2026-12-16", "2026-12-21")).toBe(true);
  });
  it("is false for today, later days and empty text", () => {
    expect(startsInThePast("2026-12-21", "2026-12-21")).toBe(false);
    expect(startsInThePast("2027-01-01", "2026-12-21")).toBe(false);
    expect(startsInThePast("", "2026-12-21")).toBe(false);
  });
  it("formats today with two-digit month and day", () => {
    expect(todayIso(new Date(2026, 0, 5))).toBe("2026-01-05");
  });
});

describe("startsTooFarInThePast", () => {
  it("allows today, 14 days back, and any later day", () => {
    expect(startsTooFarInThePast("2026-12-21", "2026-12-21")).toBe(false);
    expect(startsTooFarInThePast("2026-12-07", "2026-12-21")).toBe(false);
    expect(startsTooFarInThePast("2027-02-01", "2026-12-21")).toBe(false);
  });
  it("refuses 15 days back or more", () => {
    expect(startsTooFarInThePast("2026-12-06", "2026-12-21")).toBe(true);
    expect(startsTooFarInThePast("2000-01-01", "2026-12-21")).toBe(true);
  });
  it("ignores text that is not a date (another message covers it)", () => {
    expect(startsTooFarInThePast("", "2026-12-21")).toBe(false);
  });
});
