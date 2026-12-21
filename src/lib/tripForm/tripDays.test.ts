import { describe, expect, it } from "vitest";
import { tripDays } from "./tripDays";

describe("tripDays", () => {
  it("lists every date from start to end", () => {
    expect(tripDays("2030-06-14", "2030-06-16")).toEqual([
      "2030-06-14",
      "2030-06-15",
      "2030-06-16",
    ]);
  });

  it("gives one day for a one-day trip and crosses month and year ends", () => {
    expect(tripDays("2030-06-14", "2030-06-14")).toEqual(["2030-06-14"]);
    expect(tripDays("2030-12-30", "2031-01-02")).toEqual([
      "2030-12-30",
      "2030-12-31",
      "2031-01-01",
      "2031-01-02",
    ]);
  });

  it("is empty when a date is missing, invalid or the end is before the start", () => {
    expect(tripDays("", "2030-06-16")).toEqual([]);
    expect(tripDays("2030-06-14", "")).toEqual([]);
    expect(tripDays("2030-02-30", "2030-03-02")).toEqual([]);
    expect(tripDays("2030-06-16", "2030-06-14")).toEqual([]);
  });

  it("stops at 14 days", () => {
    expect(tripDays("2030-06-01", "2030-12-31")).toHaveLength(14);
  });
});
