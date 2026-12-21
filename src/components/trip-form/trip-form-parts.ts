/** Everything a form section needs from the screen. */
import type { Dispatch } from "react";
import type { FieldErrors } from "@/lib/tripForm/fieldErrors";
import type { TripFormState } from "@/lib/tripForm/formState";
import type { TripFormAction } from "@/lib/tripForm/formReducer";

export type SectionProps = {
  state: TripFormState;
  dispatch: Dispatch<TripFormAction>;
  errors: FieldErrors;
  /** True while saving and after a successful save: nothing can be changed. */
  disabled: boolean;
};
