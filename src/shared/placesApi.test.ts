import { describe, expect, it } from "vitest";
import {
  searchPlacesRequestSchema,
  searchPlacesResponseSchema,
} from "./placesApi";

const place = {
  name: "Heidelberg",
  placeId: "p1",
  location: { lat: 49.4, lng: 8.69 },
};

describe("searchPlacesRequestSchema", () => {
  it("accepts 3 to 80 characters and trims spaces", () => {
    expect(searchPlacesRequestSchema.parse({ q: "  Hei  " })).toEqual({
      q: "Hei",
    });
    expect(
      searchPlacesRequestSchema.safeParse({ q: "a".repeat(80) }).success,
    ).toBe(true);
  });

  it("rejects too short, too long and missing text", () => {
    expect(searchPlacesRequestSchema.safeParse({ q: "He" }).success).toBe(
      false,
    );
    expect(searchPlacesRequestSchema.safeParse({ q: "   " }).success).toBe(
      false,
    );
    expect(
      searchPlacesRequestSchema.safeParse({ q: "a".repeat(81) }).success,
    ).toBe(false);
    expect(searchPlacesRequestSchema.safeParse({}).success).toBe(false);
  });
});

describe("searchPlacesResponseSchema", () => {
  it("accepts up to 5 places and rejects 6", () => {
    expect(
      searchPlacesResponseSchema.safeParse({ places: Array(5).fill(place) })
        .success,
    ).toBe(true);
    expect(
      searchPlacesResponseSchema.safeParse({ places: Array(6).fill(place) })
        .success,
    ).toBe(false);
  });
});
