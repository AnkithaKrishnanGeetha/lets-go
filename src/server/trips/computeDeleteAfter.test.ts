import { describe, expect, it } from "vitest";
import { tripSchema } from "@/shared/trip";
import { computeDeleteAfter } from "./computeDeleteAfter";

describe("computeDeleteAfter, automatic deletion on (end + 30 days)", () => {
  it.each([
    ["2030-01-03", "2030-02-02"],
    ["2030-01-31", "2030-03-02"], // across a short month
    ["2030-12-15", "2031-01-14"], // across a year end
    ["2032-02-01", "2032-03-02"], // leap year
    ["2030-02-01", "2030-03-03"], // non-leap year
  ])("%s gives %s", (end, expected) => {
    expect(computeDeleteAfter(end, true)).toBe(expected);
  });
});

describe("computeDeleteAfter, automatic deletion off (end + 3 months)", () => {
  it.each([
    ["2030-01-03", "2030-04-03"],
    ["2030-05-31", "2030-08-31"], // target month has 31 days
    ["2030-08-31", "2030-11-30"], // clamped: November has 30 days
    ["2030-10-31", "2031-01-31"], // year rollover
    ["2030-11-30", "2031-02-28"], // clamped to a non-leap February
    ["2031-11-29", "2032-02-29"], // leap February keeps the 29th
    ["2031-11-30", "2032-02-29"], // clamped to a leap February
    ["2030-12-01", "2031-03-01"],
  ])("%s gives %s", (end, expected) => {
    expect(computeDeleteAfter(end, false)).toBe(expected);
  });
});

describe("computeDeleteAfter, end of the calendar", () => {
  it("still works up to the last representable date", () => {
    expect(computeDeleteAfter("9999-09-30", false)).toBe("9999-12-30");
    expect(computeDeleteAfter("9999-11-30", true)).toBe("9999-12-30");
  });

  it("throws a clear error instead of returning a broken date after year 9999", () => {
    expect(() => computeDeleteAfter("9999-12-15", false)).toThrow(
      "after the year 9999",
    );
    expect(() => computeDeleteAfter("9999-12-31", true)).toThrow(
      "after the year 9999",
    );
  });
});

describe("computeDeleteAfter, bad input", () => {
  it("throws for a date that does not exist", () => {
    expect(() => computeDeleteAfter("2030-02-30", false)).toThrow();
    expect(() => computeDeleteAfter("tomorrow", true)).toThrow();
  });
});

describe("computeDeleteAfter and tripSchema agree on the last end date", () => {
  const trip = (endDate: string, autoDeleteAfterTrip: boolean) => ({
    destination: {
      name: "Heidelberg",
      placeId: "place-hd",
      location: { lat: 49.4, lng: 8.69 },
    },
    startDate: endDate,
    endDate,
    group: { adults: 2, childrenAges: [] },
    autoDeleteAfterTrip,
  });

  it.each([false, true])(
    "the last accepted end date has a deletion date (automatic deletion %s)",
    (auto) => {
      expect(tripSchema.safeParse(trip("9999-09-30", auto)).success).toBe(true);
      expect(() => computeDeleteAfter("9999-09-30", auto)).not.toThrow();
    },
  );

  it("the first rejected end date is the first one the default rule cannot store", () => {
    expect(tripSchema.safeParse(trip("9999-10-01", false)).success).toBe(false);
    expect(() => computeDeleteAfter("9999-10-01", false)).toThrow(
      "after the year 9999",
    );
  });
});
