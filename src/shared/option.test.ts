import { describe, expect, it } from "vitest";
import { optionSchema } from "./option";

const validOption = {
  id: "opt-1",
  placeId: "place-1",
  name: "Technik Museum",
  category: "museum",
  travelMinutes: 12,
  openingHoursToday: { opensAt: "09:00", closesAt: "18:00" },
  weather: { temperatureC: 14, precipitationProbability: 80 },
  suitableFor: "Indoor and fun for kids aged 5 to 8",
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
