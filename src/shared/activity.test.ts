import { describe, expect, it } from "vitest";
import { activitySchema } from "./activity";

describe("activitySchema", () => {
  it("accepts day and name only; type defaults to unknown", () => {
    const result = activitySchema.parse({ day: "2026-06-14", name: "Castle" });
    expect(result.type).toBe("unknown");
  });

  it("accepts a time and a matched place; rejects bad times", () => {
    const place = {
      name: "Castle",
      placeId: "p1",
      location: { lat: 49.4, lng: 8.7 },
    };
    expect(
      activitySchema.safeParse({
        day: "2026-06-14",
        name: "Castle",
        time: "10:00",
        place,
      }).success,
    ).toBe(true);
    expect(
      activitySchema.safeParse({
        day: "2026-06-14",
        name: "Castle",
        time: "25:00",
      }).success,
    ).toBe(false);
    expect(
      activitySchema.safeParse({
        day: "2026-06-14",
        name: "Castle",
        time: "9:5",
      }).success,
    ).toBe(false);
  });

  it("rejects an empty name and an unknown type", () => {
    expect(
      activitySchema.safeParse({ day: "2026-06-14", name: "  " }).success,
    ).toBe(false);
    expect(
      activitySchema.safeParse({
        day: "2026-06-14",
        name: "Castle",
        type: "sunny",
      }).success,
    ).toBe(false);
  });

  it("defaults the Plan B marker to false", () => {
    expect(
      activitySchema.parse({ day: "2026-06-14", name: "Castle" }).isPlanB,
    ).toBe(false);
  });

  it("lower-cases an activity id, so an upper-case copy still matches its row", () => {
    const result = activitySchema.parse({
      id: "ABCDEF12-3456-4789-8ABC-DEF123456789",
      day: "2026-06-14",
      name: "Castle",
    });
    expect(result.id).toBe("abcdef12-3456-4789-8abc-def123456789");
  });
});
