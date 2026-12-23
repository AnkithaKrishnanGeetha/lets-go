import { describe, expect, it } from "vitest";
import {
  LATER_DAY_MESSAGE,
  planBAvailability,
  planBButtonState,
  tripDaysMessage,
} from "./availability";

const trip = { startDate: "2026-06-14", endDate: "2026-06-17" };

describe("planBAvailability (REQ-2.1)", () => {
  it("is enabled on a trip day, including the first and the last", () => {
    for (const today of ["2026-06-14", "2026-06-15", "2026-06-17"]) {
      expect(planBAvailability(trip, today)).toEqual({ enabled: true });
    }
  });
  it("is disabled before and after the trip, with the dates in the message", () => {
    for (const today of ["2026-06-13", "2026-06-18"]) {
      expect(planBAvailability(trip, today)).toEqual({
        enabled: false,
        message:
          "Plan B works on your trip days (14–17 June). To change your dates, edit your trip.",
      });
    }
  });
  it("writes a range across two months with both months", () => {
    const result = planBAvailability(
      { startDate: "2026-06-30", endDate: "2026-07-02" },
      "2026-08-01",
    );
    expect(result).toMatchObject({
      enabled: false,
      message: expect.stringContaining("(30 June – 2 July)"),
    });
  });
  it("writes a one-day trip in the singular", () => {
    const result = planBAvailability(
      { startDate: "2026-06-14", endDate: "2026-06-14" },
      "2026-06-15",
    );
    expect(result).toEqual({
      enabled: false,
      message:
        "Plan B works on your trip day (14 June). To change your date, edit your trip.",
    });
  });
});

describe("tripDaysMessage (REQ-2.1)", () => {
  it("is the sentence the disabled button and the server refusal both show", () => {
    expect(tripDaysMessage(trip)).toBe(
      "Plan B works on your trip days (14–17 June). To change your dates, edit your trip.",
    );
  });
});

describe("planBButtonState (REQ-3.1, decision 37)", () => {
  const dates =
    "Plan B works on your trip days (14–17 June). To change your dates, edit your trip.";
  it("is enabled on today's page when today is a trip day (first and last day included)", () => {
    for (const today of ["2026-06-14", "2026-06-15", "2026-06-17"]) {
      expect(planBButtonState(trip, today, today)).toEqual({ kind: "enabled" });
    }
  });
  it("is hidden on a past day, during the trip and after it", () => {
    expect(planBButtonState(trip, "2026-06-15", "2026-06-14")).toEqual({
      kind: "hidden",
    });
    expect(planBButtonState(trip, "2026-06-20", "2026-06-17")).toEqual({
      kind: "hidden",
    });
  });
  it("is disabled on a later day of a trip under way, pointing to Edit trip", () => {
    expect(planBButtonState(trip, "2026-06-15", "2026-06-16")).toEqual({
      kind: "disabled",
      message: LATER_DAY_MESSAGE,
    });
    expect(LATER_DAY_MESSAGE).toBe(
      "Plan B works on the day itself. To change this day's plans, edit your trip.",
    );
  });
  it("is disabled with the trip-days sentence before the trip", () => {
    expect(planBButtonState(trip, "2026-06-10", "2026-06-14")).toEqual({
      kind: "disabled",
      message: dates,
    });
  });
});
