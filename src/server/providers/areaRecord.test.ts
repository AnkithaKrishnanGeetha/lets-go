import { describe, expect, it } from "vitest";
import { isAreaRecord, type AddressComponent } from "./areaRecord";

const c = (longText: string, ...types: string[]): AddressComponent => ({
  longText,
  types,
});

// Real Google components for the place called "Heidelberg" at Fahrtgasse 18.
const heidelbergRecord = [
  c("18", "street_number"),
  c("Fahrtgasse", "route"),
  c("Altstadt", "sublocality_level_1", "sublocality", "political"),
  c("Heidelberg", "locality", "political"),
  c("Heidelberg", "administrative_area_level_3", "political"),
  c("Germany", "country", "political"),
  c("69117", "postal_code"),
];
// Real Google components for Europa-Center.
const europaCenter = [
  c("Germany", "country", "political"),
  c("Heidelberger Altstadt", "sublocality_level_1", "sublocality", "political"),
  c("Heidelberg", "locality", "political"),
  c("69115", "postal_code"),
];

describe("isAreaRecord", () => {
  it("is true when the name is the town of its own address (real Google data)", () => {
    expect(isAreaRecord("Heidelberg", heidelbergRecord)).toBe(true);
  });

  it("is true for the district, ignoring case, accents and spaces", () => {
    expect(isAreaRecord("  ALTSTADT ", heidelbergRecord)).toBe(true);
    expect(
      isAreaRecord("Düsseldorf", [c("Dusseldorf", "locality", "political")]),
    ).toBe(true);
  });

  it("is false for real places, even with the town in the name", () => {
    expect(isAreaRecord("Europa - Center", europaCenter)).toBe(false);
    expect(isAreaRecord("Hotel Heidelberg", heidelbergRecord)).toBe(false);
    expect(isAreaRecord("Café Extrablatt Heidelberg", heidelbergRecord)).toBe(
      false,
    );
  });

  it("a venue named like its STREET is not an area record (1234 Broadway)", () => {
    const broadway = [
      c("1234", "street_number"),
      c("Broadway", "route"),
      c("New York", "locality", "political"),
      c("10001", "postal_code"),
    ];
    expect(isAreaRecord("Broadway", broadway)).toBe(false);
    // But a venue named like the town is.
    expect(isAreaRecord("New York", broadway)).toBe(true);
  });

  it("is false when there are no components, or an empty name", () => {
    expect(isAreaRecord("Heidelberg", undefined)).toBe(false);
    expect(isAreaRecord("Heidelberg", [])).toBe(false);
    expect(isAreaRecord("", heidelbergRecord)).toBe(false);
  });
});
