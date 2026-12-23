import { describe, expect, it } from "vitest";
import type { Activity } from "@/shared/activity";
import { nextUpActivity } from "./nextUp";

const activity = (over: Partial<Activity> & { name: string }): Activity => ({
  day: "2026-06-14",
  type: "unknown",
  isPlanB: false,
  ...over,
});
const now = { day: "2026-06-14", time: "10:00" };

describe("nextUpActivity (REQ-2.1)", () => {
  it("picks the earliest timed activity that is not before now", () => {
    const list = [
      activity({ name: "Dinner", time: "19:00" }),
      activity({ name: "Early", time: "08:00" }),
      activity({ name: "Castle", time: "11:00" }),
    ];
    expect(nextUpActivity(list, now)?.name).toBe("Castle");
  });
  it("counts an activity at exactly now as upcoming", () => {
    expect(
      nextUpActivity([activity({ name: "Now", time: "10:00" })], now)?.name,
    ).toBe("Now");
  });
  it("ignores activities without a time and activities on other days", () => {
    const list = [
      activity({ name: "Anytime" }),
      activity({ name: "Tomorrow", day: "2026-06-15", time: "11:00" }),
    ];
    expect(nextUpActivity(list, now)).toBeUndefined();
  });
  it("breaks a tie at the same time by name", () => {
    const list = [
      activity({ name: "Zoo", time: "11:00" }),
      activity({ name: "Aquarium", time: "11:00" }),
    ];
    expect(nextUpActivity(list, now)?.name).toBe("Aquarium");
  });
  it("returns nothing for an empty day", () => {
    expect(nextUpActivity([], now)).toBeUndefined();
  });
});
