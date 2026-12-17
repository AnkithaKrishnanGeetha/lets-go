import { describe, expect, it } from "vitest";
import { makeActivity, makeSituation } from "../../../test/fixtures/situation";
import { getDeadline } from "./getDeadline";

const affected = makeActivity({ name: "Boat tour", time: "14:00" });

describe("getDeadline", () => {
  it("is 22:00 when there is no other activity today", () => {
    const situation = makeSituation({
      affectedActivity: affected,
      dayActivities: [affected],
    });
    expect(getDeadline(situation)).toBe("22:00");
  });

  it("is the time of the activity after the affected one, ignoring the affected one", () => {
    const later = makeActivity({ name: "Dinner", time: "18:30" });
    const situation = makeSituation({
      affectedActivity: affected,
      dayActivities: [affected, later],
    });
    expect(getDeadline(situation)).toBe("18:30");
  });

  it("ignores later activities without a time and activities on other days", () => {
    const situation = makeSituation({
      affectedActivity: affected,
      dayActivities: [
        affected,
        makeActivity({ name: "Anytime thing" }),
        makeActivity({ name: "Tomorrow", day: "2026-06-15", time: "15:00" }),
      ],
    });
    expect(getDeadline(situation)).toBe("22:00");
  });

  it("uses the earliest of several later activities", () => {
    const situation = makeSituation({
      affectedActivity: affected,
      dayActivities: [
        affected,
        makeActivity({ name: "Dinner", time: "19:00" }),
        makeActivity({ name: "Ice cream", time: "16:00" }),
      ],
    });
    expect(getDeadline(situation)).toBe("16:00");
  });

  it("ignores activities that have already started, so the deadline is never in the past", () => {
    const started = makeActivity({ name: "Boat", time: "10:00" });
    const lunch = makeActivity({ name: "Lunch", time: "11:00" });
    const base = { now: { day: "2026-06-14", time: "11:30" } };
    expect(
      getDeadline(
        makeSituation({
          ...base,
          affectedActivity: started,
          dayActivities: [started, lunch],
        }),
      ),
    ).toBe("22:00");
    expect(
      getDeadline(
        makeSituation({
          ...base,
          affectedActivity: started,
          dayActivities: [
            started,
            lunch,
            makeActivity({ name: "Dinner", time: "18:00" }),
          ],
        }),
      ),
    ).toBe("18:00");
  });

  it("lets another activity at the same time as the affected one set the deadline", () => {
    const lunch = makeActivity({ name: "Lunch", time: "14:00" });
    const situation = makeSituation({
      affectedActivity: affected,
      dayActivities: [affected, lunch],
    });
    expect(getDeadline(situation)).toBe("14:00");
  });

  it("uses the next activity after now when the affected activity has no time", () => {
    const anytime = makeActivity({ name: "Anytime thing" });
    const situation = makeSituation({
      affectedActivity: anytime,
      dayActivities: [anytime, makeActivity({ name: "Dinner", time: "18:00" })],
    });
    expect(getDeadline(situation)).toBe("18:00");
  });

  it("uses the next activity after now when nothing is affected", () => {
    const situation = makeSituation({
      dayActivities: [
        makeActivity({ name: "Breakfast", time: "09:00" }),
        makeActivity({ name: "Castle", time: "13:00" }),
      ],
    });
    expect(getDeadline(situation)).toBe("13:00");
  });
});
