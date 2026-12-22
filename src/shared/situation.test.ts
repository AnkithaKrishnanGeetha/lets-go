import { describe, expect, it } from "vitest";
import { situationSchema } from "./situation";

const activity = {
  day: "2026-06-14",
  time: "14:00",
  name: "Boat tour",
  type: "outdoor",
};
const validSituation = {
  group: { adults: 2, childrenAges: [5, 8] },
  transport: "walking_public_transport",
  disruption: { type: "rain" },
  now: { day: "2026-06-14", time: "11:30" },
  location: { lat: 49.4, lng: 8.69 },
  affectedActivity: activity,
  dayActivities: [activity],
};

describe("situationSchema", () => {
  it("accepts a valid rain situation", () => {
    expect(situationSchema.safeParse(validSituation).success).toBe(true);
  });

  it("defaults fixedCommitments to an empty list and accepts several items", () => {
    expect(situationSchema.parse(validSituation).fixedCommitments).toEqual([]);
    const many = {
      ...validSituation,
      fixedCommitments: [activity, { ...activity, name: "Dinner booking" }],
    };
    expect(situationSchema.safeParse(many).success).toBe(true);
  });

  it("defaults excludedPlaceIds to an empty list and takes place IDs", () => {
    expect(situationSchema.parse(validSituation).excludedPlaceIds).toEqual([]);
    expect(
      situationSchema.parse({ ...validSituation, excludedPlaceIds: ["p1"] })
        .excludedPlaceIds,
    ).toEqual(["p1"]);
  });

  it("accepts no affected activity and an empty day (ideas for now)", () => {
    const rest: Record<string, unknown> = { ...validSituation };
    delete rest.affectedActivity;
    expect(
      situationSchema.safeParse({ ...rest, dayActivities: [] }).success,
    ).toBe(true);
  });

  it("accepts free text of 300 characters and rejects 301", () => {
    const free = (text: string) => ({
      ...validSituation,
      disruption: { type: "free_text", text },
    });
    expect(situationSchema.safeParse(free("a".repeat(300))).success).toBe(true);
    expect(situationSchema.safeParse(free("a".repeat(301))).success).toBe(
      false,
    );
  });

  it("accepts a free_text situation with valid text", () => {
    expect(
      situationSchema.safeParse({
        ...validSituation,
        disruption: { type: "free_text", text: "Grandma needs a rest" },
      }).success,
    ).toBe(true);
  });

  it("rejects free_text with missing, empty or blank text, with the REQ-2.2 message", () => {
    for (const text of [undefined, "", "   "]) {
      const result = situationSchema.safeParse({
        ...validSituation,
        disruption: { type: "free_text", text },
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues.map((i) => i.message)).toContain(
          "Choose a reason or describe what happened",
        );
      }
    }
  });

  it("accepts a reason button with an empty text box", () => {
    expect(
      situationSchema.safeParse({
        ...validSituation,
        disruption: { type: "rain", text: "" },
      }).success,
    ).toBe(true);
  });

  it("rejects bad items in dayActivities and fixedCommitments", () => {
    const bad = { day: "2026-06-14", name: "" };
    expect(
      situationSchema.safeParse({ ...validSituation, dayActivities: [bad] })
        .success,
    ).toBe(false);
    expect(
      situationSchema.safeParse({ ...validSituation, fixedCommitments: [bad] })
        .success,
    ).toBe(false);
  });

  it("rejects an unknown disruption type; accepts a reason with optional text", () => {
    expect(
      situationSchema.safeParse({
        ...validSituation,
        disruption: { type: "hungry" },
      }).success,
    ).toBe(false);
    expect(
      situationSchema.safeParse({
        ...validSituation,
        disruption: { type: "tired", text: "kid is cranky" },
      }).success,
    ).toBe(true);
  });

  it("rejects a missing location or time", () => {
    const noLocation: Record<string, unknown> = { ...validSituation };
    delete noLocation.location;
    expect(situationSchema.safeParse(noLocation).success).toBe(false);
    expect(
      situationSchema.safeParse({
        ...validSituation,
        now: { day: "2026-06-14" },
      }).success,
    ).toBe(false);
  });
});
