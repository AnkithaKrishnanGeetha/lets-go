import type { ActivityType, Transport } from "@/shared/common";
import type { destinationSchema } from "@/shared/trip";
import type { z } from "zod";

/** A place picked from the search list: what a trip stores as destination or activity place. */
export type PickedPlace = z.infer<typeof destinationSchema>;

export type ActivityForm = {
  /** The form's own key for this row (React key, actions). Never sent; not the stored id. */
  key: number;
  /**
   * The stored activity's id, type and Plan B mark (`activitySchema`). Edit trip fills them from
   * the loaded trip and sends them back unchanged, so the save updates the same row and never
   * resets its type or Plan B mark (REQ-1.6). A new activity has no id, "unknown" and false.
   */
  id?: string;
  type: ActivityType;
  isPlanB: boolean;
  day: string; // "YYYY-MM-DD" or ""
  time: string; // "HH:mm" or ""
  name: string;
  placeText: string; // what is typed in the place box
  place: PickedPlace | null; // set only when a result was picked
};

/**
 * Everything the user has typed, as typed (numbers stay text until Save).
 * `destination` and each activity's `place` are set only by picking a search result.
 */
export type TripFormState = {
  destinationText: string;
  destination: PickedPlace | null;
  startDate: string;
  endDate: string;
  adults: string;
  childAges: string[];
  transport: Transport;
  autoDeleteAfterTrip: boolean;
  activities: ActivityForm[];
  nextActivityKey: number;
};

/** The empty form: dates and adults empty, no children, the default transport, deletion unticked. */
export function emptyForm(): TripFormState {
  return {
    destinationText: "",
    destination: null,
    startDate: "",
    endDate: "",
    adults: "",
    childAges: [],
    transport: "walking_public_transport",
    autoDeleteAfterTrip: false,
    activities: [],
    nextActivityKey: 1,
  };
}
