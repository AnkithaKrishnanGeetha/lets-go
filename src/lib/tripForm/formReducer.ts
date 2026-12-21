import type { Transport } from "@/shared/common";
import type { PickedPlace, TripFormState } from "./formState";

export type TripFormAction =
  | { type: "setStartDate"; value: string }
  | { type: "setEndDate"; value: string }
  | { type: "setAdults"; value: string }
  | { type: "setTransport"; value: Transport }
  | { type: "setAutoDelete"; value: boolean }
  | { type: "typeDestination"; text: string }
  | { type: "pickDestination"; place: PickedPlace }
  | { type: "addChild" }
  | { type: "addChildWithAge"; age: string }
  | { type: "setChildAge"; index: number; value: string }
  | { type: "removeChild"; index: number }
  | { type: "addActivity" }
  | {
      type: "updateActivity";
      id: number;
      patch: { day?: string; time?: string; name?: string };
    }
  | { type: "removeActivity"; id: number }
  | { type: "typeActivityPlace"; id: number; text: string }
  | { type: "pickActivityPlace"; id: number; place: PickedPlace };

function mapActivity(
  state: TripFormState,
  id: number,
  change: (
    activity: TripFormState["activities"][number],
  ) => TripFormState["activities"][number],
): TripFormState {
  return {
    ...state,
    activities: state.activities.map((a) => (a.id === id ? change(a) : a)),
  };
}

/** Every change the form can make. Pure: the same state and action always give the same new state. */
export function formReducer(
  state: TripFormState,
  action: TripFormAction,
): TripFormState {
  switch (action.type) {
    case "setStartDate":
      return { ...state, startDate: action.value };
    case "setEndDate":
      return { ...state, endDate: action.value };
    case "setAdults":
      return { ...state, adults: action.value };
    case "setTransport":
      return { ...state, transport: action.value };
    case "setAutoDelete":
      return { ...state, autoDeleteAfterTrip: action.value };
    // Typing again drops the picked place at once, so the form never keeps a place that
    // does not match the text on screen.
    case "typeDestination":
      return { ...state, destinationText: action.text, destination: null };
    case "pickDestination":
      return {
        ...state,
        destinationText: action.place.name,
        destination: action.place,
      };
    case "addChild":
      return { ...state, childAges: [...state.childAges, ""] };
    case "addChildWithAge":
      return { ...state, childAges: [...state.childAges, action.age] };
    case "setChildAge":
      return {
        ...state,
        childAges: state.childAges.map((age, i) =>
          i === action.index ? action.value : age,
        ),
      };
    case "removeChild":
      return {
        ...state,
        childAges: state.childAges.filter((_, i) => i !== action.index),
      };
    case "addActivity":
      return {
        ...state,
        activities: [
          ...state.activities,
          {
            id: state.nextActivityId,
            day: "",
            time: "",
            name: "",
            placeText: "",
            place: null,
          },
        ],
        nextActivityId: state.nextActivityId + 1,
      };
    case "updateActivity":
      return mapActivity(state, action.id, (a) => ({ ...a, ...action.patch }));
    case "removeActivity":
      return {
        ...state,
        activities: state.activities.filter((a) => a.id !== action.id),
      };
    case "typeActivityPlace":
      return mapActivity(state, action.id, (a) => ({
        ...a,
        placeText: action.text,
        place: null,
      }));
    case "pickActivityPlace":
      return mapActivity(state, action.id, (a) => ({
        ...a,
        placeText: action.place.name,
        place: action.place,
      }));
  }
}
