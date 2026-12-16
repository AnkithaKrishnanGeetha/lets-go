import { describe, expect, it } from "vitest";
import { tripSchema } from "./trip";

const validTrip = {
  destination: {
    name: "Heidelberg",
    placeId: "place-hd",
    location: { lat: 49.4, lng: 8.69 },
  },
  startDate: "2026-06-14",
  endDate: "2026-06-16",
  group: { adults: 2, childrenAges: [5, 8] },
  activities: [
    { day: "2026-06-14", time: "10:00", name: "Castle" },
    { day: "2026-06-15", name: "Boat tour" },
  ],
};

function messages(input: unknown): string[] {
  const result = tripSchema.safeParse(input);
  return result.success ? [] : result.error.issues.map((i) => i.message);
}

describe("tripSchema", () => {
  it("accepts a valid sample trip", () => {
    expect(tripSchema.safeParse(validTrip).success).toBe(true);
  });

  it("defaults transport to walking_public_transport", () => {
    expect(tripSchema.parse(validTrip).transport).toBe(
      "walking_public_transport",
    );
  });

  it("rejects an unknown transport", () => {
    expect(
      tripSchema.safeParse({ ...validTrip, transport: "bike" }).success,
    ).toBe(false);
  });

  it("defaults auto-delete to off", () => {
    expect(tripSchema.parse(validTrip).autoDeleteAfterTrip).toBe(false);
  });

  it("rejects an end date before the start date", () => {
    expect(messages({ ...validTrip, endDate: "2026-06-13" })).toContain(
      "End date must be after start date",
    );
  });

  it("accepts a 14-day trip and rejects a 15-day trip", () => {
    expect(
      tripSchema.safeParse({
        ...validTrip,
        endDate: "2026-06-27",
        activities: [],
      }).success,
    ).toBe(true);
    expect(
      messages({ ...validTrip, endDate: "2026-06-28", activities: [] }),
    ).toContain("Trips can be up to 14 days");
  });

  it("rejects 0 adults and accepts 1 adult with no children", () => {
    expect(
      tripSchema.safeParse({
        ...validTrip,
        group: { adults: 0, childrenAges: [] },
      }).success,
    ).toBe(false);
    expect(
      tripSchema.safeParse({
        ...validTrip,
        group: { adults: 1, childrenAges: [] },
      }).success,
    ).toBe(true);
  });

  it("rejects more than 10 people and accepts exactly 10", () => {
    expect(
      tripSchema.safeParse({
        ...validTrip,
        group: { adults: 5, childrenAges: [1, 2, 3, 4, 5, 6] },
      }).success,
    ).toBe(false);
    expect(
      tripSchema.safeParse({
        ...validTrip,
        group: { adults: 5, childrenAges: [1, 2, 3, 4, 5] },
      }).success,
    ).toBe(true);
  });

  it("rejects child ages -1 and 18, accepts 0 and 17", () => {
    expect(
      tripSchema.safeParse({
        ...validTrip,
        group: { adults: 2, childrenAges: [-1] },
      }).success,
    ).toBe(false);
    expect(
      tripSchema.safeParse({
        ...validTrip,
        group: { adults: 2, childrenAges: [18] },
      }).success,
    ).toBe(false);
    expect(
      tripSchema.safeParse({
        ...validTrip,
        group: { adults: 2, childrenAges: [0, 17] },
      }).success,
    ).toBe(true);
  });

  it("rejects a missing destination or one without a place ID", () => {
    const withoutDestination: Record<string, unknown> = { ...validTrip };
    delete withoutDestination.destination;
    expect(messages(withoutDestination)).toContain(
      "Please choose a destination from the list",
    );
    expect(
      messages({
        ...validTrip,
        destination: {
          name: "Heidelberg",
          location: validTrip.destination.location,
        },
      }),
    ).toContain("Please choose a destination from the list");
  });

  it("rejects invalid date text", () => {
    expect(
      tripSchema.safeParse({ ...validTrip, startDate: "16/06/2026" }).success,
    ).toBe(false);
    expect(
      tripSchema.safeParse({ ...validTrip, startDate: "2026-13-40" }).success,
    ).toBe(false);
  });

  it("rejects an activity day outside the trip dates", () => {
    expect(
      tripSchema.safeParse({
        ...validTrip,
        activities: [{ day: "2026-06-20", name: "Zoo" }],
      }).success,
    ).toBe(false);
  });
});
