import { describe, expect, it } from "vitest";
import { buildHint } from "./buildHint";

const hours = { opensAt: "09:00", closesAt: "18:00" };

describe("buildHint", () => {
  it("says Indoor for an indoor category, with minutes and closing time", () => {
    expect(
      buildHint({
        category: "museum",
        travelMinutes: 12,
        openingHoursToday: hours,
      }),
    ).toBe("Indoor · 12 min away · open until 18:00");
  });

  it("says Outdoor for a park", () => {
    expect(
      buildHint({
        category: "park",
        travelMinutes: 5,
        openingHoursToday: hours,
      }),
    ).toBe("Outdoor · 5 min away · open until 18:00");
  });

  it("shows the category name for historical places and attractions", () => {
    expect(
      buildHint({
        category: "historical",
        travelMinutes: 9,
        openingHoursToday: hours,
      }),
    ).toBe("Historical · 9 min away · open until 18:00");
  });

  it("says opening hours unknown when they are missing", () => {
    expect(
      buildHint({
        category: "cafe",
        travelMinutes: 3,
        openingHoursToday: null,
      }),
    ).toBe("Indoor · 3 min away · opening hours unknown");
  });

  it("says open 24 hours for a place open from 00:00 to 00:00", () => {
    expect(
      buildHint({
        category: "park",
        travelMinutes: 4,
        openingHoursToday: { opensAt: "00:00", closesAt: "00:00" },
      }),
    ).toBe("Outdoor · 4 min away · open 24 hours");
  });

  it("still says open until 00:00 when the place opens later in the day", () => {
    expect(
      buildHint({
        category: "cafe",
        travelMinutes: 6,
        openingHoursToday: { opensAt: "08:00", closesAt: "00:00" },
      }),
    ).toBe("Indoor · 6 min away · open until 00:00");
  });
});
