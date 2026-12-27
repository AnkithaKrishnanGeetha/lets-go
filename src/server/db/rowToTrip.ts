import "server-only";
import type { activities, trips } from "@/server/db/schema";
import type { Activity } from "@/shared/activity";
import type { Trip } from "@/shared/trip";

type TripRow = typeof trips.$inferSelect;
type ActivityRow = typeof activities.$inferSelect;

/**
 * Turns database rows back into a Trip (the shared shape).
 * Empty optional columns become absent fields, not nulls.
 */
export function rowToTrip(row: TripRow, activityRows: ActivityRow[]): Trip {
  const accommodation =
    row.accommodationName !== null &&
    row.accommodationPlaceId !== null &&
    row.accommodationLat !== null &&
    row.accommodationLng !== null
      ? {
          name: row.accommodationName,
          placeId: row.accommodationPlaceId,
          location: { lat: row.accommodationLat, lng: row.accommodationLng },
        }
      : undefined;

  return {
    destination: {
      name: row.destinationName,
      placeId: row.destinationPlaceId,
      location: { lat: row.destinationLat, lng: row.destinationLng },
    },
    startDate: row.startDate,
    endDate: row.endDate,
    group: { adults: row.adults, childrenAges: row.childrenAges },
    transport: row.transport,
    ...(accommodation && { accommodation }),
    autoDeleteAfterTrip: row.autoDeleteAfterTrip,
    activities: activityRows.map(rowToActivity),
  };
}

/** One activity row as the shared Activity, with its row ID (C4); an unmatched place stays absent. */
export function rowToActivity(activity: ActivityRow): Activity {
  const place =
    activity.placeName !== null &&
    activity.placeId !== null &&
    activity.placeLat !== null &&
    activity.placeLng !== null
      ? {
          name: activity.placeName,
          placeId: activity.placeId,
          location: { lat: activity.placeLat, lng: activity.placeLng },
        }
      : undefined;
  return {
    id: activity.id,
    day: activity.day,
    ...(activity.time !== null && { time: activity.time }),
    name: activity.name,
    ...(place && { place }),
    type: activity.type,
    isPlanB: activity.isPlanB,
  };
}
