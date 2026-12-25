import { describe, expect, it } from "vitest";
import {
  countActivitiesOnRemovedDays,
  removedDaysWarning,
} from "./removedDays";

// A trip from 13 to 17 June with one activity on each of four days.
const activities = [
  { day: "2026-06-13" }, // Castle
  { day: "2026-06-15" }, // Zoo
  { day: "2026-06-16" }, // Museum
  { day: "2026-06-17" }, // Lake
];

describe("countActivitiesOnRemovedDays (REQ-1.6)", () => {
  it("counts nothing when the dates stay the same or get longer", () => {
    expect(
      countActivitiesOnRemovedDays(activities, "2026-06-13", "2026-06-17"),
    ).toBe(0);
    expect(
      countActivitiesOnRemovedDays(activities, "2026-06-12", "2026-06-20"),
    ).toBe(0);
  });
  it("counts the activities after a new, earlier end date", () => {
    expect(
      countActivitiesOnRemovedDays(activities, "2026-06-13", "2026-06-15"),
    ).toBe(2);
  });
  it("counts the activities before a new, later start date", () => {
    expect(
      countActivitiesOnRemovedDays(activities, "2026-06-14", "2026-06-17"),
    ).toBe(1);
  });
  it("counts on both sides when both dates move inwards", () => {
    expect(
      countActivitiesOnRemovedDays(activities, "2026-06-14", "2026-06-15"),
    ).toBe(3);
  });
  it("does not count activities that have no day yet", () => {
    expect(
      countActivitiesOnRemovedDays(
        [{ day: "" }, { day: "2026-06-17" }],
        "2026-06-13",
        "2026-06-15",
      ),
    ).toBe(1);
  });
  it("counts nothing when a date is missing, not a date, or the end is before the start", () => {
    expect(countActivitiesOnRemovedDays(activities, "", "2026-06-15")).toBe(0);
    expect(
      countActivitiesOnRemovedDays(activities, "2026-06-16", "not a date"),
    ).toBe(0);
    expect(
      countActivitiesOnRemovedDays(activities, "2026-06-15", "2026-06-13"),
    ).toBe(0);
  });
});

describe("removedDaysWarning (REQ-1.6)", () => {
  it("says 'activity' for one", () => {
    expect(removedDaysWarning(1)).toBe(
      "1 activity on removed days will be deleted. Continue?",
    );
  });
  it("says 'activities' for more than one", () => {
    expect(removedDaysWarning(3)).toBe(
      "3 activities on removed days will be deleted. Continue?",
    );
  });
});
