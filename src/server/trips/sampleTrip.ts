import "server-only";
import type { Trip } from "@/shared/trip";

/** A complete sample trip for tests: accommodation, a timed and an untimed activity, a matched place. */
export const sampleTrip: Trip = {
  destination: {
    name: "Heidelberg",
    placeId: "place-hd",
    location: { lat: 49.4, lng: 8.69 },
  },
  startDate: "2030-06-14",
  endDate: "2030-06-16",
  group: { adults: 2, childrenAges: [5, 8] },
  transport: "walking_public_transport",
  accommodation: {
    name: "Hotel Europa",
    placeId: "place-hotel",
    location: { lat: 49.41, lng: 8.7 },
  },
  autoDeleteAfterTrip: false,
  activities: [
    {
      day: "2030-06-14",
      time: "10:00",
      name: "Castle",
      place: {
        name: "Heidelberg Castle",
        placeId: "place-castle",
        location: { lat: 49.41, lng: 8.72 },
      },
      type: "outdoor",
      isPlanB: false,
    },
    {
      day: "2030-06-15",
      name: "Boat tour",
      type: "unknown",
      isPlanB: true,
    },
  ],
};
