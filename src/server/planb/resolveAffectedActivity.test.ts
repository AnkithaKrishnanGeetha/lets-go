import { describe, expect, it } from "vitest";
import { makeActivity } from "../../../test/fixtures/situation";
import { resolveAffectedActivity } from "./resolveAffectedActivity";

const now = { day: "2030-06-14", time: "11:00" };
const morning = makeActivity({ day: now.day, time: "09:00", name: "Market" });
const lunch = makeActivity({ day: now.day, time: "12:30", name: "Lunch" });
const castle = makeActivity({ day: now.day, time: "14:00", name: "Castle" });
const anytime = makeActivity({ day: now.day, name: "Souvenirs" });
const tomorrow = makeActivity({
  day: "2030-06-15",
  time: "11:30",
  name: "Zoo",
});

describe("resolveAffectedActivity", () => {
  it("takes the next upcoming activity today when none is named", () => {
    const result = resolveAffectedActivity(
      [castle, tomorrow, morning, lunch, anytime],
      now,
      undefined,
    );
    expect(result).toEqual({ ok: true, activity: lunch });
  });

  it("counts an activity that starts exactly now as upcoming", () => {
    const result = resolveAffectedActivity(
      [morning, lunch],
      { ...now, time: "12:30" },
      undefined,
    );
    expect(result).toEqual({ ok: true, activity: lunch });
  });

  it("has no affected activity when the day is empty or everything is over", () => {
    expect(resolveAffectedActivity([], now, undefined)).toEqual({
      ok: true,
      activity: undefined,
    });
    expect(
      resolveAffectedActivity([morning, tomorrow], now, undefined),
    ).toEqual({ ok: true, activity: undefined });
  });

  it("never picks an activity without a time as the next one", () => {
    expect(resolveAffectedActivity([anytime], now, undefined)).toEqual({
      ok: true,
      activity: undefined,
    });
  });

  it("uses the named activity when the trip has it today, even if it already started", () => {
    const result = resolveAffectedActivity([morning, lunch], now, {
      day: now.day,
      time: "09:00",
      name: "Market",
    });
    expect(result).toEqual({ ok: true, activity: morning });
  });

  it("refuses a named activity the trip does not have today (wrong name, time or day)", () => {
    const list = [morning, lunch, tomorrow];
    for (const requested of [
      { day: now.day, time: "09:00", name: "Museum" },
      { day: now.day, time: "10:00", name: "Market" },
      { day: now.day, name: "Market" },
      { day: "2030-06-15", time: "11:30", name: "Zoo" },
    ]) {
      expect(resolveAffectedActivity(list, now, requested)).toEqual({
        ok: false,
      });
    }
  });

  it("finds the named activity by its id, also among same-named ones; an unknown or not-today id is refused (B-31)", () => {
    const walkA = {
      ...makeActivity({ day: now.day, time: "10:00", name: "Morning walk" }),
      id: "a",
    };
    const walkB = {
      ...makeActivity({ day: now.day, time: "10:00", name: "Morning walk" }),
      id: "b",
    };
    const named = (id: string) => ({
      id,
      day: now.day,
      time: "10:00",
      name: "Morning walk",
    });
    expect(resolveAffectedActivity([walkA, walkB], now, named("b"))).toEqual({
      ok: true,
      activity: walkB,
    });
    expect(resolveAffectedActivity([walkA, walkB], now, named("zzz"))).toEqual({
      ok: false,
    });
    const tomorrowWalk = { ...walkB, day: "2030-06-15" };
    expect(
      resolveAffectedActivity([walkA, tomorrowWalk], now, named("b")),
    ).toEqual({ ok: false });
  });
});
