import { describe, expect, it } from "vitest";
import type { Activity } from "@/shared/activity";
import type { Trip } from "@/shared/trip";
import { editLimitMessages } from "@/shared/editLimits";
import { checkEditLimits } from "./checkEditLimits";

// Julia's trip: Lisbon, 13–17 June. Castle on 14 June, Aquarium (an accepted Plan B) on 15 June,
// Oceanarium on 16 June. Every stored activity has its row ID.
const CASTLE = "11111111-1111-4111-8111-111111111111";
const AQUARIUM = "22222222-2222-4222-8222-222222222222";
const OCEANARIUM = "33333333-3333-4333-8333-333333333333";

const castle: Activity = {
  id: CASTLE,
  day: "2030-06-14",
  time: "10:00",
  name: "Castle",
  place: {
    name: "São Jorge Castle",
    placeId: "place-castle",
    location: { lat: 38.71, lng: -9.13 },
  },
  type: "outdoor",
  isPlanB: false,
};
const aquarium: Activity = {
  id: AQUARIUM,
  day: "2030-06-15",
  time: "12:00",
  name: "Aquarium",
  type: "indoor",
  isPlanB: true,
};
const oceanarium: Activity = {
  id: OCEANARIUM,
  day: "2030-06-16",
  time: "10:00",
  name: "Oceanarium",
  type: "indoor",
  isPlanB: false,
};

const stored: Trip = {
  destination: {
    name: "Lisbon",
    placeId: "place-lisbon",
    location: { lat: 38.72, lng: -9.14 },
  },
  startDate: "2030-06-13",
  endDate: "2030-06-17",
  group: { adults: 2, childrenAges: [5, 8] },
  transport: "walking_public_transport",
  autoDeleteAfterTrip: false,
  activities: [castle, aquarium, oceanarium],
};

/** The trip as the edit screen would send it back, with some changes. */
function edited(changes: Partial<Trip>): Trip {
  return { ...stored, ...changes };
}

const BEFORE = "2030-06-10";
const DURING = "2030-06-15";
const LAST_DAY = "2030-06-17";
const AFTER = "2030-06-18";

describe("checkEditLimits: allowed edits", () => {
  it("A1: before the trip, start and end can move (not before today)", () => {
    expect(
      checkEditLimits(
        stored,
        edited({ startDate: "2030-06-12", endDate: "2030-06-18" }),
        BEFORE,
      ),
    ).toEqual({ ok: true });
  });

  it("A1: before the trip, even an activity on the first day can be changed", () => {
    const moved = { ...castle, time: "11:00" };
    expect(
      checkEditLimits(
        { ...stored, startDate: "2030-06-14" },
        edited({
          startDate: "2030-06-14",
          activities: [moved, aquarium, oceanarium],
        }),
        BEFORE,
      ),
    ).toEqual({ ok: true });
  });

  it("A3: during the trip, a future activity can be changed", () => {
    const later = { ...oceanarium, time: "11:00" };
    expect(
      checkEditLimits(
        stored,
        edited({ activities: [castle, aquarium, later] }),
        DURING,
      ),
    ).toEqual({ ok: true });
  });

  it("A4: today's activity can be changed, deleted, or one added today", () => {
    const moved = { ...aquarium, time: "13:00" };
    const lunch: Activity = {
      day: DURING,
      name: "Lunch",
      type: "unknown",
      isPlanB: false,
    };
    expect(
      checkEditLimits(
        stored,
        edited({ activities: [castle, moved, oceanarium] }),
        DURING,
      ),
    ).toEqual({ ok: true });
    expect(
      checkEditLimits(
        stored,
        edited({ activities: [castle, oceanarium, lunch] }),
        DURING,
      ),
    ).toEqual({ ok: true });
  });

  it("A5: a save that leaves the past untouched passes", () => {
    expect(checkEditLimits(stored, edited({}), DURING)).toEqual({ ok: true });
  });

  it("A5: the order of the activities in the save does not matter", () => {
    expect(
      checkEditLimits(
        stored,
        edited({ activities: [oceanarium, aquarium, castle] }),
        DURING,
      ),
    ).toEqual({ ok: true });
  });

  it("A12: the end can be shortened to today (removing later days)", () => {
    expect(
      checkEditLimits(
        stored,
        edited({ endDate: DURING, activities: [castle, aquarium] }),
        DURING,
      ),
    ).toEqual({ ok: true });
  });

  it("A13: on the last day, that day can still be edited", () => {
    const dinner: Activity = {
      day: LAST_DAY,
      name: "Dinner",
      type: "unknown",
      isPlanB: false,
    };
    expect(
      checkEditLimits(
        stored,
        edited({ activities: [...stored.activities, dinner] }),
        LAST_DAY,
      ),
    ).toEqual({ ok: true });
  });

  it("A15: destination, group and transport can change during the trip", () => {
    expect(
      checkEditLimits(
        stored,
        edited({
          group: { adults: 3, childrenAges: [5, 8] },
          transport: "car",
          destination: {
            name: "Sintra",
            placeId: "place-sintra",
            location: { lat: 38.8, lng: -9.39 },
          },
        }),
        DURING,
      ),
    ).toEqual({ ok: true });
  });
});

describe("checkEditLimits: refused edits", () => {
  it("A2: before the trip, the start can't move before today", () => {
    expect(
      checkEditLimits(stored, edited({ startDate: "2030-06-09" }), BEFORE),
    ).toEqual({
      ok: false,
      issues: [
        { path: "startDate", message: editLimitMessages.startBeforeToday },
      ],
    });
  });

  it("A6: a past activity with a changed time is refused, at that activity", () => {
    const changed = { ...castle, time: "11:00" };
    expect(
      checkEditLimits(
        stored,
        edited({ activities: [changed, aquarium, oceanarium] }),
        DURING,
      ),
    ).toEqual({
      ok: false,
      issues: [
        { path: "activities.0.day", message: editLimitMessages.pastChanged },
      ],
    });
  });

  it("A6: every field of a past activity counts: name, place, type, Plan B mark", () => {
    const changes: Partial<Activity>[] = [
      { name: "Castle tour" },
      { place: undefined },
      { type: "indoor" },
      { isPlanB: true },
      { time: undefined },
    ];
    for (const change of changes) {
      const result = checkEditLimits(
        stored,
        edited({
          activities: [{ ...castle, ...change }, aquarium, oceanarium],
        }),
        DURING,
      );
      expect(result.ok).toBe(false);
    }
  });

  it("A7: deleting a past activity is refused (general message: it has no field any more)", () => {
    expect(
      checkEditLimits(
        stored,
        edited({ activities: [aquarium, oceanarium] }),
        DURING,
      ),
    ).toEqual({
      ok: false,
      issues: [{ path: "activities", message: editLimitMessages.pastDeleted }],
    });
  });

  it("A7: sending a past activity without its id counts as deleting it and adding a new one", () => {
    const withoutId = { ...castle, id: undefined };
    const result = checkEditLimits(
      stored,
      edited({ activities: [withoutId, aquarium, oceanarium] }),
      DURING,
    );
    expect(result).toEqual({
      ok: false,
      issues: [
        { path: "activities.0.day", message: editLimitMessages.addedOnPastDay },
        { path: "activities", message: editLimitMessages.pastDeleted },
      ],
    });
  });

  it("A8: adding an activity on a past day is refused", () => {
    const lunch: Activity = {
      day: "2030-06-14",
      name: "Lunch",
      type: "unknown",
      isPlanB: false,
    };
    expect(
      checkEditLimits(
        stored,
        edited({ activities: [...stored.activities, lunch] }),
        DURING,
      ),
    ).toEqual({
      ok: false,
      issues: [
        { path: "activities.3.day", message: editLimitMessages.addedOnPastDay },
      ],
    });
  });

  it("A9: moving a future activity to a past day is refused", () => {
    const moved = { ...oceanarium, day: "2030-06-14" };
    expect(
      checkEditLimits(
        stored,
        edited({ activities: [castle, aquarium, moved] }),
        DURING,
      ),
    ).toEqual({
      ok: false,
      issues: [
        { path: "activities.2.day", message: editLimitMessages.addedOnPastDay },
      ],
    });
  });

  it("A9: moving a past activity to a future day is refused (it changes the past)", () => {
    const moved = { ...castle, day: "2030-06-16" };
    expect(
      checkEditLimits(
        stored,
        edited({ activities: [moved, aquarium, oceanarium] }),
        DURING,
      ),
    ).toEqual({
      ok: false,
      issues: [
        { path: "activities.0.day", message: editLimitMessages.pastChanged },
      ],
    });
  });

  it("A10: once the trip has started, the start date can't change, not even to today", () => {
    for (const startDate of ["2030-06-12", "2030-06-14", DURING]) {
      const result = checkEditLimits(
        stored,
        edited({
          startDate,
          activities:
            startDate === DURING ? [aquarium, oceanarium] : stored.activities,
        }),
        DURING,
      );
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.issues[0]).toEqual({
          path: "startDate",
          message: editLimitMessages.startLocked,
        });
      }
    }
  });

  it("A11: the end date can't be before today", () => {
    expect(
      checkEditLimits(
        stored,
        edited({ endDate: "2030-06-14", activities: [castle] }),
        DURING,
      ),
    ).toEqual({
      ok: false,
      issues: [{ path: "endDate", message: editLimitMessages.endBeforeToday }],
    });
  });

  it("A14: an ended trip can't be edited at all, and nothing else is checked", () => {
    expect(checkEditLimits(stored, edited({}), AFTER)).toEqual({
      ok: false,
      issues: [{ path: "", message: editLimitMessages.tripEnded }],
    });
  });

  it("reports every problem at once, in the order of the form", () => {
    const changed = { ...castle, name: "Castle tour" };
    const result = checkEditLimits(
      stored,
      edited({
        startDate: "2030-06-14",
        endDate: "2030-06-14",
        activities: [changed],
      }),
      DURING,
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.issues.map((issue) => issue.path)).toEqual([
        "startDate",
        "endDate",
        "activities.0.day",
      ]);
    }
  });
});
