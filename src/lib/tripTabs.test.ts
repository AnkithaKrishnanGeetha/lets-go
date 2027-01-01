import { describe, expect, it } from "vitest";
import {
  currentTab,
  showsTabBar,
  formatDayMonth,
  tabHref,
  tabsFor,
  todayState,
} from "./tripTabs";

describe("tabsFor (REQ-1.7)", () => {
  it("gives the owner Today, Trip, Share and Settings, in that order", () => {
    expect(tabsFor("owner").map((t) => t.id)).toEqual([
      "today",
      "trip",
      "share",
      "settings",
    ]);
  });
  it("gives the share link only Today and Trip", () => {
    expect(tabsFor("share").map((t) => t.label)).toEqual(["Today", "Trip"]);
  });
});

describe("todayState", () => {
  it("is open on every day of the trip, including the first and the last", () => {
    for (const today of ["2026-06-13", "2026-06-14", "2026-06-15"]) {
      expect(todayState("2026-06-13", "2026-06-15", today)).toEqual({
        kind: "open",
        date: today,
      });
    }
  });
  it("is open on a one-day trip", () => {
    expect(todayState("2026-06-13", "2026-06-13", "2026-06-13").kind).toBe(
      "open",
    );
  });
  it("is disabled the day before the start, with the start date as hint", () => {
    expect(todayState("2026-06-13", "2026-06-15", "2026-06-12")).toEqual({
      kind: "disabled",
      hint: "Your trip starts on 13 June",
    });
  });
  it("is disabled the day after the end", () => {
    expect(todayState("2026-06-13", "2026-06-15", "2026-06-16")).toEqual({
      kind: "disabled",
      hint: "Your trip has ended",
    });
  });
  it("works across a month and a year boundary", () => {
    expect(todayState("2026-12-30", "2027-01-02", "2027-01-01").kind).toBe(
      "open",
    );
    expect(todayState("2026-12-30", "2027-01-02", "2027-01-03").kind).toBe(
      "disabled",
    );
  });
});

describe("formatDayMonth", () => {
  it("writes the day without a leading zero and the month in English", () => {
    expect(formatDayMonth("2026-06-03")).toBe("3 June");
    expect(formatDayMonth("2026-12-31")).toBe("31 December");
  });
});

describe("tabHref", () => {
  it("sends Today straight to the day for the given date", () => {
    expect(tabHref("tok", "today", "2026-06-14")).toBe(
      "/trips/tok/day/2026-06-14",
    );
  });
  it("links the other tabs", () => {
    expect(tabHref("tok", "trip", null)).toBe("/trips/tok");
    expect(tabHref("tok", "share", null)).toBe("/trips/tok/share");
    expect(tabHref("tok", "settings", null)).toBe("/trips/tok/settings");
  });
  it("encodes the token", () => {
    expect(tabHref("a/b", "trip", null)).toBe("/trips/a%2Fb");
  });
});

describe("currentTab", () => {
  const today = "2026-06-14";
  it("highlights the tab of the page", () => {
    expect(currentTab("/trips/tok", "tok", today)).toBe("trip");
    expect(currentTab("/trips/tok/share", "tok", today)).toBe("share");
    expect(currentTab("/trips/tok/settings", "tok", today)).toBe("settings");
  });
  it("highlights Today on today's day page only", () => {
    expect(currentTab("/trips/tok/day/2026-06-14", "tok", today)).toBe("today");
    expect(currentTab("/trips/tok/day/2026-06-15", "tok", today)).toBe("trip");
  });
  it("falls back to Trip for an unknown path", () => {
    expect(currentTab("/somewhere", "tok", today)).toBe("trip");
  });
});

describe("showsTabBar (REQ-1.7)", () => {
  it("hides the tab bar on the Edit trip screen", () => {
    expect(showsTabBar("/trips/tok/edit", "tok")).toBe(false);
    expect(showsTabBar("/trips/tok/edit/", "tok")).toBe(false);
  });
  it("shows it on the overview, the day pages, Share and Settings", () => {
    for (const path of [
      "/trips/tok",
      "/trips/tok/day/2026-06-14",
      "/trips/tok/share",
      "/trips/tok/settings",
    ]) {
      expect(showsTabBar(path, "tok")).toBe(true);
    }
  });
});
