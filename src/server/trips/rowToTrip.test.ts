import { describe, expect, it } from "vitest";
import { rowToTrip } from "@/server/db/rowToTrip";
import { sampleTrip } from "./sampleTrip";
import { tripToRows } from "./tripToRows";

const stored = {
  ownerTokenHash: "owner-hash",
  shareTokenHash: "share-hash",
  deleteAfter: "2030-09-16",
};

// Turns the insert rows into what the database would give back (ids added).
function asStoredRows(trip: typeof sampleTrip) {
  const { tripRow, activityRows } = tripToRows(trip, stored);
  return {
    tripRow: {
      id: "trip-1",
      createdAt: new Date(),
      ...tripRow,
    } as Parameters<typeof rowToTrip>[0],
    activityRows: activityRows.map((row, index) => ({
      id: `activity-${index}`,
      tripId: "trip-1",
      ...row,
    })) as Parameters<typeof rowToTrip>[1],
  };
}

// The trip as read back: every activity carries its row ID (C4).
function withRowIds(trip: typeof sampleTrip) {
  return {
    ...trip,
    activities: trip.activities.map((activity, index) => ({
      id: `activity-${index}`,
      ...activity,
    })),
  };
}

describe("tripToRows and rowToTrip", () => {
  it("round-trips a complete trip to exactly the same trip", () => {
    const { tripRow, activityRows } = asStoredRows(sampleTrip);
    expect(rowToTrip(tripRow, activityRows)).toEqual(withRowIds(sampleTrip));
  });

  it("reads each activity back with its row ID (C4: edits update rows by ID)", () => {
    const { tripRow, activityRows } = asStoredRows(sampleTrip);
    const ids = rowToTrip(tripRow, activityRows).activities.map((a) => a.id);
    expect(ids).toEqual(activityRows.map((row) => row.id));
  });

  it("never copies an id sent with a new trip into the rows (the database makes its own)", () => {
    const trip = {
      ...sampleTrip,
      activities: sampleTrip.activities.map((activity) => ({
        ...activity,
        id: "11111111-1111-4111-8111-111111111111",
      })),
    };
    const { activityRows } = tripToRows(trip, stored);
    expect(activityRows.length).toBeGreaterThan(0);
    for (const row of activityRows) expect("id" in row).toBe(false);
  });

  it("stores the hashes and the deletion date, and no raw token field", () => {
    const { tripRow } = tripToRows(sampleTrip, stored);
    expect(tripRow.ownerTokenHash).toBe("owner-hash");
    expect(tripRow.shareTokenHash).toBe("share-hash");
    expect(tripRow.deleteAfter).toBe("2030-09-16");
    expect(Object.keys(tripRow).join()).not.toMatch(/ownerToken$|shareToken$/);
  });

  it("writes empty optional values as nulls and reads them back as absent fields", () => {
    const trip = {
      ...sampleTrip,
      accommodation: undefined,
      activities: [
        {
          day: "2030-06-14",
          name: "Walk",
          type: "unknown" as const,
          isPlanB: false,
        },
      ],
    };
    const { tripRow, activityRows } = tripToRows(trip, stored);
    expect(tripRow.accommodationName).toBeNull();
    expect(tripRow.accommodationPlaceId).toBeNull();
    expect(tripRow.accommodationLat).toBeNull();
    expect(tripRow.accommodationLng).toBeNull();
    expect(activityRows[0].time).toBeNull();
    expect(activityRows[0].placeId).toBeNull();

    const back = asStoredRows(trip);
    const result = rowToTrip(back.tripRow, back.activityRows);
    expect(result).toEqual(withRowIds(trip));
    expect("accommodation" in result).toBe(false);
    expect("time" in result.activities[0]).toBe(false);
    expect("place" in result.activities[0]).toBe(false);
  });

  it("gives a trip without activities an empty list", () => {
    const trip = { ...sampleTrip, activities: [] };
    const back = asStoredRows(trip);
    expect(rowToTrip(back.tripRow, back.activityRows).activities).toEqual([]);
  });
});
