import { describe, expect, it } from "vitest";
import type { Activity } from "@/shared/activity";
import type { Trip } from "@/shared/trip";
import {
  dayCards,
  daysOfTrip,
  describeActivityCount,
  describeDeletion,
  describeGroup,
  formatDayHeading,
  formatTripDates,
  orderActivities,
} from "./tripOverview";
import { transportLabel } from "./transportLabels";

const activity = (over: Partial<Activity> & { name: string }): Activity => ({
  day: "2026-06-13",
  type: "unknown",
  isPlanB: false,
  ...over,
});

const tripOf = (
  startDate: string,
  endDate: string,
  activities: Activity[] = [],
): Trip => ({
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
  activities,
});

describe("daysOfTrip", () => {
  it("lists one day, three days and fourteen days", () => {
    expect(daysOfTrip("2026-06-13", "2026-06-13")).toEqual(["2026-06-13"]);
    expect(daysOfTrip("2026-06-13", "2026-06-15")).toEqual([
      "2026-06-13",
      "2026-06-14",
      "2026-06-15",
    ]);
    expect(daysOfTrip("2026-06-01", "2026-06-14")).toHaveLength(14);
  });
  it("crosses a month and a year boundary", () => {
    expect(daysOfTrip("2026-12-30", "2027-01-02")).toEqual([
      "2026-12-30",
      "2026-12-31",
      "2027-01-01",
      "2027-01-02",
    ]);
  });
  it("is empty for bad or reversed dates", () => {
    expect(daysOfTrip("2026-06-15", "2026-06-13")).toEqual([]);
    expect(daysOfTrip("nope", "2026-06-13")).toEqual([]);
  });
});

describe("orderActivities (F14)", () => {
  it("orders by time, no-time last, same time by name", () => {
    const list = [
      activity({ name: "Ice cream" }),
      activity({ name: "Zoo", time: "10:00" }),
      activity({ name: "Castle", time: "09:30" }),
      activity({ name: "Boat", time: "10:00" }),
      activity({ name: "Bakery" }),
    ];
    expect(orderActivities(list).map((a) => a.name)).toEqual([
      "Castle",
      "Boat",
      "Zoo",
      "Bakery",
      "Ice cream",
    ]);
  });
  it("does not change the input", () => {
    const list = [
      activity({ name: "B", time: "10:00" }),
      activity({ name: "A", time: "09:00" }),
    ];
    orderActivities(list);
    expect(list.map((a) => a.name)).toEqual(["B", "A"]);
  });
});

describe("dayCards (REQ-1.5)", () => {
  const many = (n: number) =>
    Array.from({ length: n }, (_, i) =>
      activity({ name: `A${i}`, time: `1${i}:00` }),
    );

  it("counts the activities of a day: 0, 1 and 5", () => {
    const zero = dayCards(tripOf("2026-06-13", "2026-06-13"), "2026-01-01")[0];
    expect(zero.activityCount).toBe(0);
    const one = dayCards(
      tripOf("2026-06-13", "2026-06-13", many(1)),
      "2026-01-01",
    )[0];
    expect(one.activityCount).toBe(1);
    const five = dayCards(
      tripOf("2026-06-13", "2026-06-13", many(5)),
      "2026-01-01",
    )[0];
    expect(five.activityCount).toBe(5);
  });
  it("highlights today only when it is inside the trip", () => {
    const trip = tripOf("2026-06-13", "2026-06-15");
    expect(dayCards(trip, "2026-06-14").map((c) => c.isToday)).toEqual([
      false,
      true,
      false,
    ]);
    expect(dayCards(trip, "2026-06-12").some((c) => c.isToday)).toBe(false);
    expect(dayCards(trip, "2026-06-16").some((c) => c.isToday)).toBe(false);
  });
  it("makes 14 cards for a 14-day trip and keeps days apart", () => {
    const trip = tripOf("2026-06-01", "2026-06-14", [
      activity({ name: "Day one", day: "2026-06-01" }),
      activity({ name: "Day two", day: "2026-06-02" }),
    ]);
    const cards = dayCards(trip, "2026-01-01");
    expect(cards).toHaveLength(14);
    expect(cards[0].activityCount).toBe(1);
    expect(cards[1].activityCount).toBe(1);
    expect(cards[2].activityCount).toBe(0);
    expect(cards[1].dayIndex).toBe(2);
  });
});

describe("formatters", () => {
  it("writes the day heading", () => {
    expect(formatDayHeading("2026-06-13", 2)).toBe("Day 2 · Sat 13 June");
  });
  it("writes the trip dates", () => {
    expect(formatTripDates("2026-06-13", "2026-06-13")).toBe("13 June 2026");
    expect(formatTripDates("2026-06-13", "2026-06-15")).toBe(
      "13 June – 15 June 2026",
    );
    expect(formatTripDates("2026-12-30", "2027-01-02")).toBe(
      "30 December 2026 – 2 January 2027",
    );
  });
  it("describes the group", () => {
    expect(describeGroup({ adults: 1, childrenAges: [] })).toBe("1 adult");
    expect(describeGroup({ adults: 2, childrenAges: [] })).toBe("2 adults");
    expect(describeGroup({ adults: 2, childrenAges: [6] })).toBe(
      "2 adults, 1 child (age 6)",
    );
    expect(describeGroup({ adults: 2, childrenAges: [4, 7] })).toBe(
      "2 adults, 2 children (ages 4 and 7)",
    );
    expect(describeGroup({ adults: 2, childrenAges: [2, 4, 7] })).toBe(
      "2 adults, 3 children (ages 2, 4 and 7)",
    );
  });
  it("describes the number of activities", () => {
    expect(describeActivityCount(0)).toBe("No plans yet");
    expect(describeActivityCount(1)).toBe("1 activity planned");
    expect(describeActivityCount(3)).toBe("3 activities planned");
  });
  it("describes the deletion date and transport", () => {
    expect(describeDeletion("2027-03-12")).toBe(
      "Deleted automatically on 12 March 2027",
    );
    expect(transportLabel("car")).toBe("Car");
    expect(transportLabel("walking_public_transport")).toBe(
      "Walking and public transport",
    );
  });
});
