import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { GetTripResponse } from "@/shared/tripApi";
import { TripView } from "./trip-view";

const data: GetTripResponse = {
  trip: {
    destination: {
      name: "Heidelberg",
      placeId: "p",
      location: { lat: 49.4, lng: 8.69 },
    },
    startDate: "2026-06-13",
    endDate: "2026-06-15",
    group: { adults: 2, childrenAges: [4, 7] },
    transport: "car",
    autoDeleteAfterTrip: true,
    activities: [
      {
        day: "2026-06-13",
        time: "09:30",
        name: "Castle",
        type: "outdoor",
        isPlanB: false,
      },
      { day: "2026-06-13", name: "Ice cream", type: "unknown", isPlanB: false },
      {
        day: "2026-06-13",
        time: "14:00",
        name: "Museum",
        type: "indoor",
        isPlanB: true,
      },
    ],
  },
  deleteAfter: "2026-07-15",
  shareToken: null,
};

const render = (over: Partial<Parameters<typeof TripView>[0]> = {}) =>
  renderToStaticMarkup(
    <TripView
      data={data}
      token="tok"
      role="owner"
      today="2026-06-14"
      {...over}
    />,
  );

describe("trip overview (REQ-1.5)", () => {
  it("shows destination, dates, group, transport and deletion date", () => {
    const html = render();
    expect(html).toContain("Heidelberg");
    expect(html).toContain("13 June – 15 June 2026");
    expect(html).toContain("2 adults, 2 children (ages 4 and 7)");
    expect(html).toContain("Car");
    expect(html).toContain("Deleted automatically on 15 July 2026");
  });
  it("has one card per day linking to that day", () => {
    const html = render();
    for (const date of ["2026-06-13", "2026-06-14", "2026-06-15"]) {
      expect(html).toContain(`href="/trips/tok/day/${date}"`);
    }
    expect(html).toContain("Day 1 · Sat 13 June");
    expect(html).toContain("No plans yet");
  });
  it("shows only the number of activities on a card, not their names", () => {
    const html = render();
    expect(html).toContain("3 activities planned");
    expect(html).not.toContain("Castle");
    expect(html).not.toContain("Ice cream");
    expect(html).not.toContain("Plan B");
  });
  it("marks today's card, only when today is in the trip", () => {
    expect(render()).toContain("data-today");
    expect(render({ today: "2026-07-01" })).not.toContain("data-today");
  });
  it("shows 'Open today' only for the owner and only inside the trip dates", () => {
    expect(render()).toContain("Open today");
    expect(render()).toContain('href="/trips/tok/day/2026-06-14"');
    expect(render({ today: "2026-06-12" })).not.toContain("Open today");
    expect(render({ role: "share" })).not.toContain("Open today");
  });
  it("links 'Edit trip' to the edit screen for the owner before and during the trip (REQ-1.6)", () => {
    const link = /<a[^>]*href="\/trips\/tok\/edit"[^>]*>Edit trip<\/a>/;
    expect(render()).toMatch(link);
    expect(render({ today: "2026-06-01" })).toMatch(link);
    expect(render({ today: "2026-06-15" })).toMatch(link); // the last day
    expect(render()).not.toContain("Coming soon");
  });
  it("doesn't offer 'Edit trip' once the trip has ended, or on the share link", () => {
    expect(render({ today: "2026-06-16" })).not.toContain("Edit trip");
    expect(render({ role: "share" })).not.toContain("Edit trip");
  });
});
