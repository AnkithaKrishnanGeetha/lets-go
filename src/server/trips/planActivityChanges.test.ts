import { describe, expect, it } from "vitest";
import type { Activity } from "@/shared/activity";
import { planActivityChanges } from "./planActivityChanges";

const CASTLE = "11111111-1111-4111-8111-111111111111";
const OCEANARIUM = "33333333-3333-4333-8333-333333333333";
const OTHER_TRIP = "99999999-9999-4999-8999-999999999999";

const activity = (fields: Partial<Activity>): Activity => ({
  day: "2030-06-16",
  name: "Activity",
  type: "unknown",
  isPlanB: false,
  ...fields,
});

describe("planActivityChanges", () => {
  it("B1: an activity sent back with its id updates that row (same id)", () => {
    const later = activity({
      id: OCEANARIUM,
      name: "Oceanarium",
      time: "11:00",
    });
    expect(
      planActivityChanges(
        [CASTLE, OCEANARIUM],
        [activity({ id: CASTLE }), later],
      ),
    ).toEqual({
      update: [
        { id: CASTLE, activity: activity({ id: CASTLE }) },
        { id: OCEANARIUM, activity: later },
      ],
      insert: [],
      deleteIds: [],
    });
  });

  it("B2: an activity without an id is inserted", () => {
    const dinner = activity({ name: "Dinner" });
    expect(planActivityChanges([], [dinner])).toEqual({
      update: [],
      insert: [dinner],
      deleteIds: [],
    });
  });

  it("B3: a stored activity missing from the save is deleted", () => {
    expect(
      planActivityChanges([CASTLE, OCEANARIUM], [activity({ id: CASTLE })]),
    ).toEqual({
      update: [{ id: CASTLE, activity: activity({ id: CASTLE }) }],
      insert: [],
      deleteIds: [OCEANARIUM],
    });
  });

  it("B4: an id the trip no longer has (deleted on another phone) is inserted as new: last save wins", () => {
    const gone = activity({ id: OCEANARIUM, name: "Oceanarium" });
    expect(
      planActivityChanges([CASTLE], [activity({ id: CASTLE }), gone]),
    ).toEqual({
      update: [{ id: CASTLE, activity: activity({ id: CASTLE }) }],
      insert: [gone],
      deleteIds: [],
    });
  });

  it("B5: another trip's activity id is never updated: it becomes a new row of this trip", () => {
    const foreign = activity({ id: OTHER_TRIP, name: "Not mine" });
    const result = planActivityChanges([CASTLE], [foreign]);
    expect(result.update).toEqual([]);
    expect(result.insert).toEqual([foreign]);
    expect(result.deleteIds).toEqual([CASTLE]);
  });

  it("an empty save deletes every stored activity", () => {
    expect(planActivityChanges([CASTLE, OCEANARIUM], [])).toEqual({
      update: [],
      insert: [],
      deleteIds: [CASTLE, OCEANARIUM],
    });
  });
});
