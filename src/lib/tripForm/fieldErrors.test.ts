import { describe, expect, it } from "vitest";
import {
  fieldKeyForPath,
  remapActivityErrors,
  sortIssues,
} from "./fieldErrors";

describe("fieldKeyForPath", () => {
  it.each([
    ["destination", "destination"],
    ["destination.placeId", "destination"],
    ["startDate", "startDate"],
    ["endDate", "endDate"],
    ["transport", "transport"],
    ["group", "adults"],
    ["group.adults", "adults"],
    ["group.childrenAges", "adults"],
    ["group.childrenAges.2", "childAges.2"],
    ["activities.0.day", "activities.0.day"],
    ["activities.3.time", "activities.3.time"],
    ["activities.1.name", "activities.1.name"],
    ["activities.1.place", "activities.1.place"],
    ["activities.1.place.placeId", "activities.1.place"],
  ])("maps %s to %s", (path, key) => {
    expect(fieldKeyForPath(path)).toBe(key);
  });

  it("returns null for paths with no field in the form", () => {
    expect(fieldKeyForPath("accommodation.name")).toBeNull();
    expect(fieldKeyForPath("autoDeleteAfterTrip")).toBeNull();
    expect(fieldKeyForPath("activities.0.type")).toBeNull();
    expect(fieldKeyForPath("")).toBeNull();
  });
});

describe("sortIssues", () => {
  it("keeps the first message per field and collects the rest apart", () => {
    const { fieldErrors, unmatched } = sortIssues([
      { path: "group.adults", message: "At least 1 adult is needed" },
      { path: "group", message: "A group can have up to 10 people" },
      { path: "endDate", message: "End date must be after start date" },
      { path: "accommodation.name", message: "Name is required" },
    ]);
    expect(fieldErrors).toEqual({
      adults: "At least 1 adult is needed",
      endDate: "End date must be after start date",
    });
    expect(unmatched).toEqual(["Name is required"]);
  });
});

describe("remapActivityErrors", () => {
  it("moves an activity message to the row of the same activity in the form", () => {
    // The form shows keys 1, 2, 3; key 2 sat on a removed day and was left out of the check.
    expect(
      remapActivityErrors(
        { "activities.1.name": "Activity name is required", endDate: "x" },
        [1, 3],
        [1, 2, 3],
      ),
    ).toEqual({
      "activities.2.name": "Activity name is required",
      endDate: "x",
    });
  });
  it("changes nothing when every activity was checked", () => {
    const errors = { "activities.0.day": "Choose a day" };
    expect(remapActivityErrors(errors, [4, 5], [4, 5])).toEqual(errors);
  });
  it("drops a message for an activity the form doesn't show", () => {
    expect(
      remapActivityErrors({ "activities.2.day": "x" }, [1, 2], [1, 2]),
    ).toEqual({});
  });
});
