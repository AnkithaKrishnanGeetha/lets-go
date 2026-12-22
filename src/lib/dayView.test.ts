import { describe, expect, it } from "vitest";
import type { Activity } from "@/shared/activity";
import type { Trip } from "@/shared/trip";
import type { GetWeatherResponse } from "@/shared/weatherApi";
import {
  dayInTrip,
  isRainLikely,
  neighbours,
  nowMarkerIndex,
  showPlaceName,
  timeNow,
  weatherWindow,
} from "./dayView";

const trip = (startDate: string, endDate: string): Trip => ({
  destination: {
    name: "Heidelberg",
    placeId: "p",
    location: { lat: 49.4, lng: 8.69 },
  },
  startDate,
  endDate,
  group: { adults: 2, childrenAges: [] },
  transport: "walking_public_transport",
  autoDeleteAfterTrip: false,
  activities: [],
});

const activity = (
  name: string,
  time?: string,
  type: Activity["type"] = "outdoor",
): Activity => ({
  day: "2026-06-13",
  name,
  time,
  type,
  isPlanB: false,
});

describe("dayInTrip", () => {
  const t = trip("2026-06-13", "2026-06-15");
  it("accepts the first, a middle and the last day", () => {
    for (const d of ["2026-06-13", "2026-06-14", "2026-06-15"]) {
      expect(dayInTrip(t, d)).toBe(d);
    }
  });
  it("rejects days before and after the trip", () => {
    expect(dayInTrip(t, "2026-06-12")).toBeNull();
    expect(dayInTrip(t, "2026-06-16")).toBeNull();
  });
  it("rejects malformed and impossible dates", () => {
    for (const d of ["2026-13-40", "abc", "", "2026-6-14", "2026-02-30"]) {
      expect(dayInTrip(t, d)).toBeNull();
    }
  });
});

describe("neighbours", () => {
  const t = trip("2026-06-13", "2026-06-15");
  it("gives both neighbours for a middle day", () => {
    expect(neighbours(t, "2026-06-14")).toEqual({
      previous: "2026-06-13",
      next: "2026-06-15",
    });
  });
  it("hides Previous on the first day and Next on the last", () => {
    expect(neighbours(t, "2026-06-13")).toEqual({
      previous: null,
      next: "2026-06-14",
    });
    expect(neighbours(t, "2026-06-15")).toEqual({
      previous: "2026-06-14",
      next: null,
    });
  });
  it("has neither for a one-day trip, or a day that is not in the trip", () => {
    expect(neighbours(trip("2026-06-13", "2026-06-13"), "2026-06-13")).toEqual({
      previous: null,
      next: null,
    });
    expect(neighbours(t, "2026-07-01")).toEqual({ previous: null, next: null });
  });
});

describe("weatherWindow (REQ-3.2)", () => {
  it("is past yesterday, load today and today + 7, too_far today + 8", () => {
    const today = "2026-06-14";
    expect(weatherWindow("2026-06-13", today)).toBe("past");
    expect(weatherWindow("2026-06-14", today)).toBe("load");
    expect(weatherWindow("2026-06-21", today)).toBe("load");
    expect(weatherWindow("2026-06-22", today)).toBe("too_far");
  });
  it("crosses a month boundary", () => {
    expect(weatherWindow("2026-07-01", "2026-06-24")).toBe("load");
    expect(weatherWindow("2026-07-02", "2026-06-24")).toBe("too_far");
  });
});

describe("showPlaceName", () => {
  const place = (name: string) => ({
    name,
    placeId: "p",
    location: { lat: 1, lng: 2 },
  });
  it("shows a place name that differs from the activity name", () => {
    expect(
      showPlaceName({
        ...activity("Visit the castle"),
        place: place("Castle"),
      }),
    ).toBe(true);
  });
  it("hides it when it repeats the name (ignoring case and spaces), or when there is no place", () => {
    expect(
      showPlaceName({
        ...activity("Old Bridge"),
        place: place(" old bridge "),
      }),
    ).toBe(false);
    expect(showPlaceName(activity("Old Bridge"))).toBe(false);
  });
});

describe("isRainLikely", () => {
  const weather: GetWeatherResponse = {
    status: "available",
    hourly: [],
    rainLikely: [{ name: "Castle", time: "10:00" }],
  };
  it("matches name and time", () => {
    expect(isRainLikely(activity("Castle", "10:00"), weather)).toBe(true);
  });
  it("does not match the same name at another time, or another name", () => {
    expect(isRainLikely(activity("Castle", "11:00"), weather)).toBe(false);
    expect(isRainLikely(activity("Zoo", "10:00"), weather)).toBe(false);
  });
  it("never flags an indoor or unknown activity, even with the same name and time", () => {
    expect(isRainLikely(activity("Castle", "10:00", "indoor"), weather)).toBe(
      false,
    );
    expect(isRainLikely(activity("Castle", "10:00", "unknown"), weather)).toBe(
      false,
    );
  });
  it("never flags an activity without a time, or when there is no weather", () => {
    expect(isRainLikely(activity("Castle"), weather)).toBe(false);
    expect(isRainLikely(activity("Castle", "10:00"), null)).toBe(false);
  });
});

describe("nowMarkerIndex", () => {
  const list = [activity("A", "09:00"), activity("B", "12:00"), activity("C")];
  it("is 0 before all timed activities", () => {
    expect(nowMarkerIndex(list, "08:00")).toBe(0);
  });
  it("is between two activities", () => {
    expect(nowMarkerIndex(list, "10:30")).toBe(1);
  });
  it("is after the last timed one, before the no-time ones", () => {
    expect(nowMarkerIndex(list, "20:00")).toBe(2);
  });
  it("counts an activity at exactly now as started", () => {
    expect(nowMarkerIndex(list, "09:00")).toBe(1);
    expect(nowMarkerIndex(list, "12:00")).toBe(2);
  });
  it("is 0 when only no-time activities exist, and for an empty day", () => {
    expect(nowMarkerIndex([activity("C")], "12:00")).toBe(0);
    expect(nowMarkerIndex([], "12:00")).toBe(0);
  });
  it("is the end of the list when all activities are timed and earlier", () => {
    expect(nowMarkerIndex([activity("A", "09:00")], "23:59")).toBe(1);
  });
});

describe("timeNow", () => {
  it("writes HH:MM with leading zeros", () => {
    expect(timeNow(new Date(2026, 5, 14, 7, 5))).toBe("07:05");
    expect(timeNow(new Date(2026, 5, 14, 23, 59))).toBe("23:59");
  });
});
