import "server-only";
import type { NewActivityRow, NewTripRow } from "@/server/db/tripQueries";
import type { Trip } from "@/shared/trip";

type StoredFields = {
  ownerTokenHash: string;
  shareTokenHash: string;
  deleteAfter: string;
};

/** Turns a Trip into the rows to insert: one trip row and one row per activity. */
export function tripToRows(
  trip: Trip,
  stored: StoredFields,
): { tripRow: NewTripRow; activityRows: NewActivityRow[] } {
  return {
    tripRow: {
      ownerTokenHash: stored.ownerTokenHash,
      shareTokenHash: stored.shareTokenHash,
      destinationName: trip.destination.name,
      destinationPlaceId: trip.destination.placeId,
      destinationLat: trip.destination.location.lat,
      destinationLng: trip.destination.location.lng,
      startDate: trip.startDate,
      endDate: trip.endDate,
      adults: trip.group.adults,
      childrenAges: trip.group.childrenAges,
      transport: trip.transport,
      accommodationName: trip.accommodation?.name ?? null,
      accommodationPlaceId: trip.accommodation?.placeId ?? null,
      accommodationLat: trip.accommodation?.location.lat ?? null,
      accommodationLng: trip.accommodation?.location.lng ?? null,
      autoDeleteAfterTrip: trip.autoDeleteAfterTrip,
      deleteAfter: stored.deleteAfter,
    },
    activityRows: trip.activities.map((activity) => ({
      day: activity.day,
      time: activity.time ?? null,
      name: activity.name,
      placeName: activity.place?.name ?? null,
      placeId: activity.place?.placeId ?? null,
      placeLat: activity.place?.location.lat ?? null,
      placeLng: activity.place?.location.lng ?? null,
      type: activity.type,
      isPlanB: activity.isPlanB,
    })),
  };
}
