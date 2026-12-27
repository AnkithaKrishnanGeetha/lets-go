import "server-only";
import type {
  NewActivityRow,
  NewTripRow,
  TripEditColumns,
} from "@/server/db/tripQueries";
import type { Activity } from "@/shared/activity";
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
      ...tripColumns(trip, stored.deleteAfter),
    },
    activityRows: trip.activities.map(activityToRow),
  };
}

/**
 * A trip's own columns (no token hashes): used by create (with the hashes added) and by edit,
 * which can therefore never write a hash.
 */
export function tripColumns(trip: Trip, deleteAfter: string): TripEditColumns {
  return {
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
    deleteAfter,
  };
}

/**
 * One activity as the columns to insert or update. Its `id` is never copied: on create the
 * database makes the ID, and on edit the ID only says WHICH row to update (planActivityChanges).
 */
export function activityToRow(activity: Activity): NewActivityRow {
  return {
    day: activity.day,
    time: activity.time ?? null,
    name: activity.name,
    placeName: activity.place?.name ?? null,
    placeId: activity.place?.placeId ?? null,
    placeLat: activity.place?.location.lat ?? null,
    placeLng: activity.place?.location.lng ?? null,
    type: activity.type,
    isPlanB: activity.isPlanB,
  };
}
