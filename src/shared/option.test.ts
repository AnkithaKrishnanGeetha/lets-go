import { describe, expect, it } from "vitest";
import { optionSchema } from "./option";

const validOption = {
  id: "opt-1",
  placeId: "place-1",
  name: "Technik Museum",
  category: "museum",
  location: { lat: 49.41, lng: 8.67 },
  travelMinutes: 12,
  openingHoursToday: { opensAt: "09:00", closesAt: "18:00" },
  weather: { temperatureC: 14, precipitationProbability: 80 },
  suitableFor: "Indoor and fun for kids aged 5 to 8",
  beforeTime: "14:00",
  checks: {
    open: "passed",
    reachable: "passed",
    groupFit: "passed",
    timeWindow: "passed",
  },
};

describe("optionSchema", () => {
  it("accepts a valid option with all checks passed", () => {
    expect(optionSchema.safeParse(validOption).success).toBe(true);
  });

  it("represents unknown opening hours with an unknown open check", () => {
    const unknownHours = {
      ...validOption,
      openingHoursToday: null,
      checks: { ...validOption.checks, open: "unknown" },
    };
    expect(optionSchema.safeParse(unknownHours).success).toBe(true);
  });

  it("rejects a missing ID and a negative travel time", () => {
    expect(optionSchema.safeParse({ ...validOption, id: "" }).success).toBe(
      false,
    );
    expect(
      optionSchema.safeParse({ ...validOption, travelMinutes: -1 }).success,
    ).toBe(false);
  });

  it("carries the deadline for the Before badge and a location", () => {
    const withoutBeforeTime: Record<string, unknown> = { ...validOption };
    delete withoutBeforeTime.beforeTime;
    expect(optionSchema.safeParse(withoutBeforeTime).success).toBe(false);
    expect(
      optionSchema.safeParse({ ...validOption, beforeTime: "25:00" }).success,
    ).toBe(false);
    const withoutLocation: Record<string, unknown> = { ...validOption };
    delete withoutLocation.location;
    expect(optionSchema.safeParse(withoutLocation).success).toBe(false);
  });

  it("requires exactly the four checks", () => {
    const three: Record<string, string> = { ...validOption.checks };
    delete three.timeWindow;
    expect(
      optionSchema.safeParse({ ...validOption, checks: three }).success,
    ).toBe(false);
    expect(
      optionSchema.safeParse({
        ...validOption,
        checks: { ...validOption.checks, extra: "passed" },
      }).success,
    ).toBe(false);
  });
});
