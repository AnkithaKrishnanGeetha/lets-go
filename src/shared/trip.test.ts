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

function accepts(input: unknown): boolean {
  return tripSchema.safeParse(input).success;
}

describe("tripSchema", () => {
  it("accepts a valid sample trip", () => {
    expect(accepts(validTrip)).toBe(true);
  });

  it("defaults transport to walking_public_transport", () => {
    expect(tripSchema.parse(validTrip).transport).toBe(
      "walking_public_transport",
    );
  });

  it("rejects an unknown transport", () => {
    expect(accepts({ ...validTrip, transport: "bike" })).toBe(false);
  });

  describe("accommodation", () => {
    const accommodation = {
      name: "Hotel Europa",
      placeId: "place-hotel",
      location: { lat: 49.41, lng: 8.7 },
    };

    it("is optional", () => {
      expect(accepts(validTrip)).toBe(true);
      expect(tripSchema.parse(validTrip).accommodation).toBeUndefined();
    });

    it("accepts a whole place", () => {
      expect(accepts({ ...validTrip, accommodation })).toBe(true);
    });

    it("rejects a name without a place ID or location", () => {
      expect(accepts({ ...validTrip, accommodation: { name: "Hotel" } })).toBe(
        false,
      );
      expect(
        accepts({
          ...validTrip,
          accommodation: { name: "Hotel", placeId: "p" },
        }),
      ).toBe(false);
    });

    it("rejects an empty name or an empty place ID", () => {
      expect(
        accepts({
          ...validTrip,
          accommodation: { ...accommodation, name: "" },
        }),
      ).toBe(false);
      expect(
        accepts({
          ...validTrip,
          accommodation: { ...accommodation, placeId: "" },
        }),
      ).toBe(false);
    });
  });

  it("defaults auto-delete to off", () => {
    expect(tripSchema.parse(validTrip).autoDeleteAfterTrip).toBe(false);
  });

  it("rejects an end date before the start date", () => {
    expect(messages({ ...validTrip, endDate: "2026-06-13" })).toContain(
      "End date must be after start date",
    );
  });

  it("accepts a one-day trip (start date equals end date)", () => {
    expect(
      accepts({
        ...validTrip,
        endDate: "2026-06-14",
        activities: [{ day: "2026-06-14", name: "Castle" }],
      }),
    ).toBe(true);
  });

  it("accepts a 14-day trip and rejects a 15-day trip", () => {
    expect(
      accepts({ ...validTrip, endDate: "2026-06-27", activities: [] }),
    ).toBe(true);
    expect(
      messages({ ...validTrip, endDate: "2026-06-28", activities: [] }),
    ).toContain("Trips can be up to 14 days");
  });

  it("accepts the last end date whose deletion date exists and rejects later ones", () => {
    const trip = { ...validTrip, activities: [] };
    expect(
      accepts({ ...trip, startDate: "9999-09-30", endDate: "9999-09-30" }),
    ).toBe(true);
    for (const endDate of ["9999-10-01", "9999-12-15"]) {
      const result = tripSchema.safeParse({
        ...trip,
        startDate: "9999-09-30",
        endDate,
      });
      expect(result.success).toBe(false);
      expect(
        result.error?.issues.some(
          (i) =>
            i.path.join(".") === "endDate" &&
            i.message === "That end date is too far in the future",
        ),
      ).toBe(true);
    }
  });

  it("counts days correctly across a month end, a year end and a leap day", () => {
    const trip = { ...validTrip, activities: [] };
    // 14 days: 25 Jan to 7 Feb
    expect(
      accepts({ ...trip, startDate: "2026-01-25", endDate: "2026-02-07" }),
    ).toBe(true);
    expect(
      accepts({ ...trip, startDate: "2026-01-25", endDate: "2026-02-08" }),
    ).toBe(false);
    // 14 days across the year end
    expect(
      accepts({ ...trip, startDate: "2026-12-25", endDate: "2027-01-07" }),
    ).toBe(true);
    expect(
      accepts({ ...trip, startDate: "2026-12-25", endDate: "2027-01-08" }),
    ).toBe(false);
    // 14 days across 29 Feb 2028
    expect(
      accepts({ ...trip, startDate: "2028-02-20", endDate: "2028-03-04" }),
    ).toBe(true);
    expect(
      accepts({ ...trip, startDate: "2028-02-20", endDate: "2028-03-05" }),
    ).toBe(false);
  });

  it("rejects 0 adults and accepts 1 adult with no children", () => {
    expect(
      messages({ ...validTrip, group: { adults: 0, childrenAges: [] } }),
    ).toContain("At least 1 adult is needed");
    expect(
      accepts({ ...validTrip, group: { adults: 1, childrenAges: [] } }),
    ).toBe(true);
  });

  it("rejects more than 10 people and accepts exactly 10", () => {
    expect(
      messages({
        ...validTrip,
        group: { adults: 5, childrenAges: [1, 2, 3, 4, 5, 6] },
      }),
    ).toContain("A group can have up to 10 people");
    expect(
      accepts({
        ...validTrip,
        group: { adults: 5, childrenAges: [1, 2, 3, 4, 5] },
      }),
    ).toBe(true);
  });

  it("rejects child ages -1 and 18, accepts 0 and 17", () => {
    expect(
      accepts({ ...validTrip, group: { adults: 2, childrenAges: [-1] } }),
    ).toBe(false);
    expect(
      accepts({ ...validTrip, group: { adults: 2, childrenAges: [18] } }),
    ).toBe(false);
    expect(
      accepts({ ...validTrip, group: { adults: 2, childrenAges: [0, 17] } }),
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

  it("rejects invalid dates in the start date, end date and activity day", () => {
    const badDate = "Use a real date in the format YYYY-MM-DD";
    expect(messages({ ...validTrip, startDate: "16/06/2026" })).toContain(
      badDate,
    );
    expect(messages({ ...validTrip, startDate: "2026-13-40" })).toContain(
      badDate,
    );
    expect(messages({ ...validTrip, endDate: "2026-02-30" })).toContain(
      badDate,
    );
    expect(
      messages({
        ...validTrip,
        activities: [{ day: "2026-06-31", name: "Zoo" }],
      }),
    ).toContain(badDate);
  });

  it("rejects an activity day outside the trip dates", () => {
    for (const day of ["2026-06-13", "2026-06-17"]) {
      const result = tripSchema.safeParse({
        ...validTrip,
        activities: [{ day, name: "Zoo" }],
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toBe(
          "Activity day must be within the trip dates",
        );
        expect(result.error.issues[0].path).toEqual(["activities", 0, "day"]);
      }
    }
  });

  it("accepts activities exactly on the first and the last day", () => {
    expect(
      accepts({
        ...validTrip,
        activities: [
          { day: "2026-06-14", name: "Arrival" },
          { day: "2026-06-16", name: "Departure" },
        ],
      }),
    ).toBe(true);
  });
});
