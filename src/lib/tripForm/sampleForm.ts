import { emptyForm, type PickedPlace, type TripFormState } from "./formState";

// Test data only: a complete, valid form (Heidelberg, 14–16 June 2030, 2 adults, children 5 and 8).
export const heidelberg: PickedPlace = {
  name: "Heidelberg",
  placeId: "place-hd",
  location: { lat: 49.4, lng: 8.69 },
};

export const castle: PickedPlace = {
  name: "Heidelberg Castle",
  placeId: "place-castle",
  location: { lat: 49.41, lng: 8.72 },
};

export function validForm(changes: Partial<TripFormState> = {}): TripFormState {
  return {
    ...emptyForm(),
    destinationText: "Heidelberg",
    destination: heidelberg,
    startDate: "2030-06-14",
    endDate: "2030-06-16",
    adults: "2",
    childAges: ["5", "8"],
    ...changes,
  };
}
