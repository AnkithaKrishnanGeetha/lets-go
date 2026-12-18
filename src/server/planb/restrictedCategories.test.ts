import { describe, expect, it } from "vitest";
import { isOfferedFor } from "./restrictedCategories";

describe("isOfferedFor", () => {
  it("offers clinics for Sick only", () => {
    expect(isOfferedFor("clinic", "sick")).toBe(true);
    for (const type of [
      "rain",
      "tired",
      "bored",
      "traffic",
      "free_text",
    ] as const) {
      expect(isOfferedFor("clinic", type)).toBe(false);
    }
  });

  it("offers every other category for every reason, even odd names", () => {
    expect(isOfferedFor("park", "tired")).toBe(true);
    expect(isOfferedFor("constructor", "rain")).toBe(true);
    expect(isOfferedFor("__proto__", "bored")).toBe(true);
  });

  it("Sick offers only pharmacy, clinic and cafe", () => {
    for (const category of ["pharmacy", "clinic", "cafe"]) {
      expect(isOfferedFor(category, "sick")).toBe(true);
    }
    for (const category of [
      "bar",
      "spa",
      "park",
      "museum",
      "place",
      "constructor",
    ]) {
      expect(isOfferedFor(category, "sick")).toBe(false);
    }
  });
});
