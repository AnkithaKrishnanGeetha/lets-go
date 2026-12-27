import { describe, expect, it } from "vitest";
import {
  createTripRequestSchema,
  createTripResponseSchema,
  getTripResponseSchema,
  updateTripQuerySchema,
  updateTripRequestSchema,
} from "./tripApi";

const trip = {
  destination: {
    name: "Heidelberg",
    placeId: "place-hd",
    location: { lat: 49.4, lng: 8.69 },
  },
  startDate: "2026-06-14",
  endDate: "2026-06-16",
  group: { adults: 2, childrenAges: [5, 8] },
};
const token = "A".repeat(43);
const otherToken = "B".repeat(43);

describe("createTripRequestSchema", () => {
  it("accepts a valid trip", () => {
    expect(createTripRequestSchema.safeParse(trip).success).toBe(true);
  });

  it("gives the clear message when no destination is chosen", () => {
    const { destination: _destination, ...withoutDestination } = trip;
    void _destination;
    const result = createTripRequestSchema.safeParse(withoutDestination);
    expect(result.success).toBe(false);
    expect(JSON.stringify(result.error?.issues)).toContain(
      "Please choose a destination from the list",
    );
  });

  it("applies the trip rules: at most 14 days and 10 people", () => {
    expect(
      createTripRequestSchema.safeParse({ ...trip, endDate: "2026-06-28" })
        .success,
    ).toBe(false);
    expect(
      createTripRequestSchema.safeParse({
        ...trip,
        group: { adults: 6, childrenAges: [1, 2, 3, 4, 5] },
      }).success,
    ).toBe(false);
  });
});

describe("createTripResponseSchema", () => {
  it("accepts the two tokens", () => {
    expect(
      createTripResponseSchema.safeParse({
        ownerToken: token,
        shareToken: otherToken,
      }).success,
    ).toBe(true);
  });

  it("rejects a token that is not 43 URL-safe characters", () => {
    expect(
      createTripResponseSchema.safeParse({
        ownerToken: "short",
        shareToken: otherToken,
      }).success,
    ).toBe(false);
  });

  it("rejects extra keys such as a hash", () => {
    expect(
      createTripResponseSchema.safeParse({
        ownerToken: token,
        shareToken: otherToken,
        ownerTokenHash: "abc",
      }).success,
    ).toBe(false);
  });
});

describe("getTripResponseSchema", () => {
  const valid = { trip, deleteAfter: "2026-09-16", shareToken: token };

  it("accepts a trip with its deletion date and share token", () => {
    expect(getTripResponseSchema.safeParse(valid).success).toBe(true);
  });

  it("accepts a null share token (the share link is unavailable)", () => {
    expect(
      getTripResponseSchema.safeParse({ ...valid, shareToken: null }).success,
    ).toBe(true);
  });

  it("rejects a share token that is malformed or missing", () => {
    expect(
      getTripResponseSchema.safeParse({ ...valid, shareToken: "short" })
        .success,
    ).toBe(false);
    const { shareToken: _shareToken, ...withoutShareToken } = valid;
    void _shareToken;
    expect(getTripResponseSchema.safeParse(withoutShareToken).success).toBe(
      false,
    );
  });

  it("rejects a bad deletion date", () => {
    expect(
      getTripResponseSchema.safeParse({ ...valid, deleteAfter: "soon" })
        .success,
    ).toBe(false);
  });

  it("rejects extra keys: the owner token and hashes never leave", () => {
    expect(
      getTripResponseSchema.safeParse({ ...valid, ownerToken: otherToken })
        .success,
    ).toBe(false);
    expect(
      getTripResponseSchema.safeParse({ ...valid, shareTokenHash: "abc" })
        .success,
    ).toBe(false);
  });
});

describe("updateTripRequestSchema and updateTripQuerySchema", () => {
  const id1 = "11111111-1111-4111-8111-111111111111";
  const id2 = "22222222-2222-4222-8222-222222222222";
  const withActivities = (activities: object[]) => ({ ...trip, activities });

  it("accepts a trip with and without activity ids", () => {
    const parsed = updateTripRequestSchema.parse(
      withActivities([
        { id: id1, day: "2026-06-14", name: "Castle" },
        { day: "2026-06-15", name: "Dinner" },
      ]),
    );
    expect(parsed.activities[0].id).toBe(id1);
    expect(parsed.activities[1].id).toBeUndefined();
  });

  it("refuses the same activity id twice, on the second one", () => {
    const result = updateTripRequestSchema.safeParse(
      withActivities([
        { id: id1, day: "2026-06-14", name: "Castle" },
        { id: id1, day: "2026-06-15", name: "Copy" },
        { id: id2, day: "2026-06-15", name: "Other" },
      ]),
    );
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].path).toEqual(["activities", 1, "id"]);
  });

  it("refuses the same id twice even when one copy is in upper case", () => {
    const result = updateTripRequestSchema.safeParse(
      withActivities([
        { id: id1, day: "2026-06-14", name: "Castle" },
        { id: id1.toUpperCase(), day: "2026-06-15", name: "Copy" },
      ]),
    );
    expect(result.success).toBe(false);
  });

  it("refuses an id that is not a uuid, and keeps the trip rules", () => {
    expect(
      updateTripRequestSchema.safeParse(
        withActivities([{ id: "row-1", day: "2026-06-14", name: "Castle" }]),
      ).success,
    ).toBe(false);
    expect(
      updateTripRequestSchema.safeParse({ ...trip, endDate: "2026-06-30" })
        .success,
    ).toBe(false);
  });

  it("needs today as a real date", () => {
    expect(
      updateTripQuerySchema.safeParse({ today: "2026-06-15" }).success,
    ).toBe(true);
    expect(updateTripQuerySchema.safeParse({}).success).toBe(false);
    expect(
      updateTripQuerySchema.safeParse({ today: "15.06.2026" }).success,
    ).toBe(false);
  });
});
