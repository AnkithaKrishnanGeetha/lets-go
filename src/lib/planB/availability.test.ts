import { describe, expect, it } from "vitest";
import { planBAvailability, tripDaysMessage } from "./availability";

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
