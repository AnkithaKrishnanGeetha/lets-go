import type { Trip } from "@/shared/trip";
import type { TripFormState } from "./formState";

/**
 * Edit trip (REQ-1.6): the loaded trip as the form shows it. Numbers become the text in their
 * boxes, a picked place shows its name, a missing time is an empty box. Each activity keeps its
 * stored id, type and Plan B mark, so saving updates the same rows and changes nothing the form
 * has no box for. The accommodation is not in the form; the server keeps it (decision log #45).
 */
export function formFromTrip(trip: Trip): TripFormState {
  return {
    destinationText: trip.destination.name,
    destination: trip.destination,
    startDate: trip.startDate,
    endDate: trip.endDate,
    adults: String(trip.group.adults),
    childAges: trip.group.childrenAges.map(String),
    transport: trip.transport,
    autoDeleteAfterTrip: trip.autoDeleteAfterTrip,
    activities: trip.activities.map((activity, index) => ({
      key: index + 1,
      id: activity.id,
      type: activity.type,
      isPlanB: activity.isPlanB,
      day: activity.day,
      time: activity.time ?? "",
      name: activity.name,
      placeText: activity.place?.name ?? "",
      place: activity.place ?? null,
    })),
    nextActivityKey: trip.activities.length + 1,
  };
}
