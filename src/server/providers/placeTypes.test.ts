import { describe, expect, it } from "vitest";
import { categoryFromGoogle } from "./placeTypes";

describe("categoryFromGoogle: medical places", () => {
  it("files a medical place as clinic even when Google calls it a spa", () => {
    expect(categoryFromGoogle("spa", ["spa", "doctor"])).toBe("clinic");
    expect(categoryFromGoogle(undefined, ["spa", "doctor"])).toBe("clinic");
    expect(
      categoryFromGoogle("beauty_salon", [
        "beauty_salon",
        "spa",
        "doctor",
        "health",
      ]),
    ).toBe("clinic");
    expect(categoryFromGoogle("dermatologist", ["spa", "dermatologist"])).toBe(
      "clinic",
    );
  });

  it("files every mapped medical type as clinic", () => {
    for (const type of [
      "hospital",
      "doctor",
      "dermatologist",
      "dentist",
      "dental_clinic",
      "medical_lab",
      "physiotherapist",
    ]) {
      expect(categoryFromGoogle(type, [type, "spa"])).toBe("clinic");
    }
  });

  it("keeps a real spa, park or pharmacy as it is", () => {
    expect(categoryFromGoogle("spa", ["spa", "health"])).toBe("spa");
    expect(categoryFromGoogle("park", ["park"])).toBe("park");
    expect(categoryFromGoogle("pharmacy", ["pharmacy", "doctor"])).toBe(
      "pharmacy",
    );
  });

  it("a pharmacy type anywhere keeps the place a pharmacy, in any order", () => {
    expect(categoryFromGoogle("drugstore", ["pharmacy", "doctor"])).toBe(
      "pharmacy",
    );
    expect(categoryFromGoogle("drugstore", ["doctor", "pharmacy"])).toBe(
      "pharmacy",
    );
    expect(categoryFromGoogle(undefined, ["pharmacy", "doctor"])).toBe(
      "pharmacy",
    );
  });

  it("keeps a café or restaurant that lists a doctor as a side type", () => {
    expect(categoryFromGoogle("cafe", ["cafe", "doctor"])).toBe("cafe");
    expect(categoryFromGoogle("restaurant", ["restaurant", "doctor"])).toBe(
      "restaurant",
    );
    expect(categoryFromGoogle("coffee_shop", ["coffee_shop", "doctor"])).toBe(
      "cafe",
    );
  });

  it("adult-only types still win over clinic (decision 27)", () => {
    expect(categoryFromGoogle("doctor", ["doctor", "bar"])).toBe("bar");
    expect(categoryFromGoogle("hospital", ["hospital", "night_club"])).toBe(
      "nightclub",
    );
    expect(categoryFromGoogle("spa", ["spa", "doctor", "casino"])).toBe(
      "casino",
    );
    expect(
      categoryFromGoogle("restaurant", ["restaurant", "doctor", "night_club"]),
    ).toBe("nightclub");
  });
});
