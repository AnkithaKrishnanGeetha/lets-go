import { describe, expect, it } from "vitest";
import type { Trip } from "@/shared/trip";
import { formFromTrip } from "./formFromTrip";
import { formReducer } from "./formReducer";
import { castle, heidelberg } from "./sampleForm";
import { toTripCandidate } from "./toTripCandidate";

const MUSEUM_ID = "0f9a3c1e-5b7d-4e2a-9c8b-1a2b3c4d5e6f";
const WALK_ID = "1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d";

// Julia's trip: Heidelberg, 14–16 June 2030, 2 adults, children 5 and 8, by car.
const trip: Trip = {
  destination: heidelberg,
  startDate: "2030-06-14",
  endDate: "2030-06-16",
  group: { adults: 2, childrenAges: [5, 8] },
  transport: "car",
  autoDeleteAfterTrip: true,
  activities: [
    {
      id: MUSEUM_ID,
      day: "2030-06-15",
      time: "10:00",
      name: "Castle",
      place: castle,
      type: "indoor",
      isPlanB: true,
    },
    {
      id: WALK_ID,
      day: "2030-06-16",
      name: "Walk",
      type: "unknown",
      isPlanB: false,
    },
  ],
};

describe("formFromTrip", () => {
  it("fills every box from the trip", () => {
    expect(formFromTrip(trip)).toMatchObject({
      destinationText: "Heidelberg",
      destination: heidelberg,
      startDate: "2030-06-14",
      endDate: "2030-06-16",
      adults: "2",
      childAges: ["5", "8"],
      transport: "car",
      autoDeleteAfterTrip: true,
    });
  });

  it("keeps each activity's id, type, Plan B mark and place", () => {
    const [castleRow] = formFromTrip(trip).activities;
    expect(castleRow).toMatchObject({
      id: MUSEUM_ID,
      type: "indoor",
      isPlanB: true,
      day: "2030-06-15",
      time: "10:00",
      name: "Castle",
      placeText: "Heidelberg Castle",
      place: castle,
    });
  });

  it("shows a missing time and place as empty boxes", () => {
    const walk = formFromTrip(trip).activities[1];
    expect(walk).toMatchObject({ time: "", placeText: "", place: null });
  });

  it("gives every row its own key, and a new activity a key not yet used", () => {
    const state = formReducer(formFromTrip(trip), { type: "addActivity" });
    const keys = state.activities.map((a) => a.key);
    expect(new Set(keys).size).toBe(3);
  });

  it("sends back the same activities when nothing was changed", () => {
    expect(toTripCandidate(formFromTrip(trip)).activities).toEqual([
      trip.activities[0],
      { ...trip.activities[1], time: undefined, place: undefined },
    ]);
  });
});
