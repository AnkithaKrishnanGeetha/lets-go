import { describe, expect, it } from "vitest";
import type { Activity } from "@/shared/activity";
import { reloadedAffected } from "./reloadedAffected";

const zoo: Activity = {
  id: "11111111-1111-4111-8111-111111111111",
  day: "2030-06-15",
  time: "15:00",
  name: "Zoo",
  type: "outdoor",
  isPlanB: false,
};
const dinner: Activity = {
  id: "22222222-2222-4222-8222-222222222222",
  day: "2030-06-15",
  time: "19:00",
  name: "Dinner",
  type: "unknown",
  isPlanB: false,
};

describe("reloadedAffected", () => {
  it("gives the fresh copy of the same activity, found by id (its time changed)", () => {
    const moved = { ...zoo, time: "16:00" };
    expect(reloadedAffected(zoo, [dinner, moved])).toEqual(moved);
  });

  it("gives null when the activity was deleted, so the retry names no activity", () => {
    expect(reloadedAffected(zoo, [dinner])).toBeNull();
  });

  it("gives null when the session named no activity, or one without an id", () => {
    expect(reloadedAffected(null, [zoo])).toBeNull();
    expect(reloadedAffected({ ...zoo, id: undefined }, [zoo])).toBeNull();
  });
});
