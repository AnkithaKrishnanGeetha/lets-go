import { describe, expect, it } from "vitest";
import { candidateSchema } from "./candidate";

const validCandidate = {
  placeId: "place-1",
  name: "Technik Museum",
  category: "museum",
  location: { lat: 49.41, lng: 8.67 },
  openingHoursToday: { opensAt: "09:00", closesAt: "18:00" },
};

describe("candidateSchema", () => {
  it("accepts a valid candidate", () => {
    expect(candidateSchema.safeParse(validCandidate).success).toBe(true);
  });

  it("accepts unknown opening hours (null)", () => {
    expect(
      candidateSchema.safeParse({ ...validCandidate, openingHoursToday: null })
        .success,
    ).toBe(true);
  });

  it("rejects an empty place ID", () => {
    expect(
      candidateSchema.safeParse({ ...validCandidate, placeId: "" }).success,
    ).toBe(false);
  });

  it("rejects a bad location", () => {
    expect(
      candidateSchema.safeParse({
        ...validCandidate,
        location: { lat: 100, lng: 8.67 },
      }).success,
    ).toBe(false);
  });
});
