import { describe, expect, it } from "vitest";
import type { Trip } from "@/shared/trip";
import {
  editableDays,
  hasStarted,
  isLockedActivity,
  saveNotes,
  withoutRemovedDays,
} from "./editRules";
import { formFromTrip } from "./formFromTrip";
import { heidelberg } from "./sampleForm";

const munich = {
  name: "Munich",
  placeId: "place-muc",
  location: { lat: 48.14, lng: 11.58 },
};

const CASTLE = "00000000-0000-4000-8000-000000000010";
const ZOO = "00000000-0000-4000-8000-000000000012";
const DINNER = "00000000-0000-4000-8000-000000000013";
const MUSEUM = "00000000-0000-4000-8000-000000000014";

// Julia's trip: Heidelberg, 10–14 June 2030. Castle on the 10th, Zoo on the 12th, dinner on the
// 13th, museum on the 14th.
const trip: Trip = {
  destination: heidelberg,
  startDate: "2030-06-10",
  endDate: "2030-06-14",
  group: { adults: 2, childrenAges: [6] },
  transport: "walking_public_transport",
  autoDeleteAfterTrip: false,
  activities: [
    {
      id: CASTLE,
      day: "2030-06-10",
      name: "Castle",
      type: "unknown",
      isPlanB: false,
    },
    {
      id: ZOO,
      day: "2030-06-12",
      name: "Zoo",
      type: "unknown",
      isPlanB: false,
    },
    {
      id: DINNER,
      day: "2030-06-13",
      name: "Dinner",
      type: "unknown",
      isPlanB: false,
    },
    {
      id: MUSEUM,
      day: "2030-06-14",
      name: "Museum",
      type: "unknown",
      isPlanB: false,
    },
  ],
};

describe("isLockedActivity (today is 12 June)", () => {
  const today = "2030-06-12";
  it("locks a stored activity on a day before today", () => {
    expect(isLockedActivity({ id: CASTLE }, trip, today)).toBe(true);
  });
  it("keeps today's and later activities editable", () => {
    expect(isLockedActivity({ id: ZOO }, trip, today)).toBe(false);
    expect(isLockedActivity({ id: DINNER }, trip, today)).toBe(false);
  });
  it("never locks a new activity (no id) or an id the trip doesn't have", () => {
    expect(isLockedActivity({ id: undefined }, trip, today)).toBe(false);
    expect(
      isLockedActivity(
        { id: "00000000-0000-4000-8000-000000000099" },
        trip,
        today,
      ),
    ).toBe(false);
  });
  it("locks nothing before the trip has started", () => {
    expect(isLockedActivity({ id: CASTLE }, trip, "2030-06-08")).toBe(false);
  });
});

describe("hasStarted", () => {
  it("is false on the start day itself and before it, true after it", () => {
    expect(hasStarted(trip, "2030-06-09")).toBe(false);
    expect(hasStarted(trip, "2030-06-10")).toBe(false);
    expect(hasStarted(trip, "2030-06-11")).toBe(true);
  });
});

describe("editableDays", () => {
  it("offers the trip days from today on", () => {
    expect(editableDays("2030-06-10", "2030-06-14", "2030-06-12")).toEqual([
      "2030-06-12",
      "2030-06-13",
      "2030-06-14",
    ]);
  });
  it("offers every day of a trip that hasn't started", () => {
    expect(editableDays("2030-06-10", "2030-06-11", "2030-06-01")).toEqual([
      "2030-06-10",
      "2030-06-11",
    ]);
  });
});

describe("withoutRemovedDays", () => {
  it("drops exactly the activities outside the new dates", () => {
    const state = { ...formFromTrip(trip), endDate: "2030-06-12" };
    expect(withoutRemovedDays(state).activities.map((a) => a.name)).toEqual([
      "Castle",
      "Zoo",
    ]);
  });
  it("keeps an activity without a day (the form reports it) and keeps all when a date is missing", () => {
    const state = formFromTrip(trip);
    const noDay = { ...state.activities[1], key: 9, id: undefined, day: "" };
    const withEmpty = { ...state, activities: [...state.activities, noDay] };
    expect(withoutRemovedDays(withEmpty).activities).toHaveLength(5);
    expect(
      withoutRemovedDays({ ...state, endDate: "" }).activities,
    ).toHaveLength(4);
  });
});

describe("saveNotes", () => {
  it("is empty when no activity is removed and the destination is the same", () => {
    expect(saveNotes(trip, formFromTrip(trip))).toEqual([]);
  });
  it("asks about the removed days, in the plural and the singular", () => {
    const two = { ...formFromTrip(trip), endDate: "2030-06-12" };
    expect(saveNotes(trip, two)).toEqual([
      "2 activities on removed days will be deleted. Continue?",
    ]);
    const one = { ...formFromTrip(trip), endDate: "2030-06-13" };
    expect(saveNotes(trip, one)).toEqual([
      "1 activity on removed days will be deleted. Continue?",
    ]);
  });
  it("gives the destination note when another place was picked", () => {
    const state = { ...formFromTrip(trip), destination: munich };
    expect(saveNotes(trip, state)).toEqual([
      "Activity places may no longer match the new destination. Please check your activities.",
    ]);
  });
  it("gives both, the removed-days question first", () => {
    const state = {
      ...formFromTrip(trip),
      destination: munich,
      endDate: "2030-06-13",
    };
    expect(saveNotes(trip, state)).toEqual([
      "1 activity on removed days will be deleted. Continue?",
      "Activity places may no longer match the new destination. Please check your activities.",
    ]);
  });
  it("gives no note while the destination is typed but not picked (the form reports that)", () => {
    const state = { ...formFromTrip(trip), destination: null };
    expect(saveNotes(trip, state)).toEqual([]);
  });
});
