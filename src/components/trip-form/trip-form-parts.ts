/** Everything a form section needs from the screen. */
import type { Dispatch } from "react";
import type { FieldErrors } from "@/lib/tripForm/fieldErrors";
import type { TripFormState } from "@/lib/tripForm/formState";
import type { TripFormAction } from "@/lib/tripForm/formReducer";
import type { Trip } from "@/shared/trip";

/** Edit trip (REQ-1.6): the trip as stored and the device's date, for the past-days rule. */
export type EditView = { stored: Trip; today: string };

export type SectionProps = {
  state: TripFormState;
  dispatch: Dispatch<TripFormAction>;
  errors: FieldErrors;
  /** True while saving and after a successful save: nothing can be changed. */
  disabled: boolean;
  /** Set on the Edit trip screen; absent on Create trip. */
  edit?: EditView;
};
