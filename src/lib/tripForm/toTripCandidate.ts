import type { TripFormState } from "./formState";

const WHOLE_NUMBER = /^\d+$/;

/** A whole number typed in a box, or null when it is empty or not a whole number. */
export function wholeNumber(text: string): number | null {
  const trimmed = text.trim();
  return WHOLE_NUMBER.test(trimmed) ? Number(trimmed) : null;
}

/**
 * The form state as the object `tripSchema` checks (and the API receives).
 * A count or age that is not a whole number gets a harmless placeholder (1 adult, age 0): the
 * form reports the real problem itself first (validateTripForm), and the placeholder only lets
 * the schema still check everything else in the same pass.
 */
export function toTripCandidate(state: TripFormState) {
  return {
    destination: state.destination ?? undefined,
    startDate: state.startDate,
    endDate: state.endDate,
    group: {
      adults: wholeNumber(state.adults) ?? 1,
      childrenAges: state.childAges.map((age) => wholeNumber(age) ?? 0),
    },
    transport: state.transport,
    autoDeleteAfterTrip: state.autoDeleteAfterTrip,
    // id, type and Plan B mark go back as loaded, so Edit trip updates the same stored row.
    activities: state.activities.map((activity) => ({
      id: activity.id,
      day: activity.day,
      time: activity.time === "" ? undefined : activity.time,
      name: activity.name,
      place: activity.place ?? undefined,
      type: activity.type,
      isPlanB: activity.isPlanB,
    })),
  };
}
