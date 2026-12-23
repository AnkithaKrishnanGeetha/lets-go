import { describe, expect, it } from "vitest";
import { activityTypeForCategory } from "./activityTypeForCategory";

describe("activityTypeForCategory", () => {
  it.each(["park", "historical"])("%s is outdoor", (category) => {
    expect(activityTypeForCategory(category)).toBe("outdoor");
  });

  it.each([
    "museum",
    "cinema",
    "cafe",
    "aquarium",
    "shopping_centre",
    "indoor_play",
    "spa",
    "pharmacy",
    "clinic",
    "restaurant",
    "bar",
    "nightclub",
    "casino",
  ])("%s is indoor", (category) => {
    expect(activityTypeForCategory(category)).toBe("indoor");
  });

  it.each(["attraction", "place", "", "something-new"])(
    "%s is unknown",
    (category) => {
      expect(activityTypeForCategory(category)).toBe("unknown");
    },
  );

  it("does not match names from the object prototype", () => {
    expect(activityTypeForCategory("constructor")).toBe("unknown");
    expect(activityTypeForCategory("toString")).toBe("unknown");
  });
});
