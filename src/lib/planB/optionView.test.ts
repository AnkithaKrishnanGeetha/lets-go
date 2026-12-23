import { describe, expect, it } from "vitest";
import type { PlanBOption } from "@/shared/planBApi";
import {
  HOURS_UNKNOWN_TEXT,
  optionCardView,
  travelNote,
  travelText,
  WALKING_NOTE,
} from "./optionView";

const option: PlanBOption = {
  id: "o1",
  placeId: "p1",
  name: "Kurpfälzisches Museum",
  category: "museum",
  location: { lat: 49.4, lng: 8.69 },
  travelMinutes: 11.6,
  openingHoursToday: { opensAt: "10:00", closesAt: "18:00" },
  weather: { temperatureC: 17.6, precipitationProbability: 62 },
  suitableFor: "Indoor · 12 min away · open until 18:00",
  beforeTime: "14:00",
  checks: {
    open: "passed",
    reachable: "passed",
    groupFit: "passed",
    timeWindow: "passed",
  },
};
const context = {
  transport: "walking_public_transport" as const,
  today: "2026-06-14",
  nowTime: "12:00",
};

describe("travel wording (decision 23)", () => {
  it("says walk for walking and public transport, drive for car", () => {
    expect(travelText(12, "walking_public_transport")).toBe("12 min walk");
    expect(travelText(12, "car")).toBe("12 min drive");
    expect(travelText(11.6, "car")).toBe("12 min drive");
  });
  it("shows the public-transport note only for walking times", () => {
    expect(travelNote("walking_public_transport")).toBe(WALKING_NOTE);
    expect(travelNote("car")).toBeNull();
  });
});

describe("optionCardView (REQ-2.3)", () => {
  it("writes the whole card and a badge for each passed check", () => {
    expect(optionCardView(option, context)).toEqual({
      name: "Kurpfälzisches Museum",
      category: "museum",
      travel: "12 min walk",
      travelMode: "walk",
      hours: "Open 10:00–18:00",
      hoursUnknown: false,
      weather: "18°C, 62% chance of rain",
      rainy: true,
      hint: "Indoor · 12 min away · open until 18:00",
      badges: ["Open", "Reachable", "Fits your group", "Before 14:00"],
      alreadyPlanned: null,
    });
  });
  it("warns instead of the Open badge when the hours are unknown", () => {
    const view = optionCardView(
      {
        ...option,
        openingHoursToday: null,
        checks: { ...option.checks, open: "unknown" },
      },
      context,
    );
    expect(view.hours).toBe(HOURS_UNKNOWN_TEXT);
    expect(view.hoursUnknown).toBe(true);
    expect(view.badges).not.toContain("Open");
  });
  it("gives no badge for a failed or unknown check", () => {
    const view = optionCardView(
      {
        ...option,
        checks: {
          open: "passed",
          reachable: "failed",
          groupFit: "unknown",
          timeWindow: "failed",
        },
      },
      context,
    );
    expect(view.badges).toEqual(["Open"]);
  });
  it("marks 50 % rain or more as rainy and uses the drive mode for a car", () => {
    const at = (probability: number) =>
      optionCardView(
        {
          ...option,
          weather: { temperatureC: 10, precipitationProbability: probability },
        },
        { ...context, transport: "car" },
      );
    expect(at(49).rainy).toBe(false);
    expect(at(50).rainy).toBe(true);
    expect(at(50).travelMode).toBe("drive");
    expect(optionCardView({ ...option, weather: null }, context).rainy).toBe(
      false,
    );
  });
  it("says 'Weather unavailable' without weather", () => {
    expect(optionCardView({ ...option, weather: null }, context).weather).toBe(
      "Weather unavailable",
    );
  });
  it("words 'Already planned' for a later day, today and a past day", () => {
    const view = (planned: PlanBOption["alreadyPlanned"]) =>
      optionCardView({ ...option, alreadyPlanned: planned }, context)
        .alreadyPlanned;
    expect(view({ day: "2026-06-15", time: "11:00" })).toBe(
      "Already planned: 15 June at 11:00",
    );
    expect(view({ day: "2026-06-14", time: "16:00" })).toBe(
      "Already planned today at 16:00",
    );
    // An activity today that is already over is a visit (decision 40).
    expect(view({ day: "2026-06-14", time: "09:00" })).toBe(
      "You were here today at 09:00",
    );
    expect(view({ day: "2026-06-14", time: "12:00" })).toBe(
      "Already planned today at 12:00",
    );
    expect(view({ day: "2026-06-13", time: "11:00" })).toBe(
      "You were here on 13 June",
    );
  });
});
