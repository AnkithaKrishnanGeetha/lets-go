"use client";

import { useReducer, useRef, useState } from "react";
import type { Trip } from "@/shared/trip";
import { remapActivityErrors, type FieldErrors } from "./fieldErrors";
import { emptyForm, type TripFormState } from "./formState";
import { formReducer, type TripFormAction } from "./formReducer";
import { todayIso } from "./pastDates";
import { describeSaveError } from "./saveError";
import { mayStartSave, phaseAfterSave, type SavePhase } from "./saveGuard";
import { validateTripForm, type EditContext } from "./validateTripForm";

export type SubmitResult<T> = { ok: true; value: T } | { ok: false };

export type TripFormOptions = {
  /** What the form starts with (Edit trip: the loaded trip). Default: the empty form. */
  initial?: TripFormState;
  /** The device's date for the date rules. Default: read at each check. */
  today?: string;
  /** Edit trip: the stored trip, so the past-days rule applies (REQ-1.6). */
  edit?: EditContext;
  /** What is checked and saved instead of the form as shown (Edit trip: without removed days). */
  prepare?: (state: TripFormState) => TripFormState;
};

const keysOf = (state: TripFormState) => state.activities.map((a) => a.key);

/**
 * The trip form: what the user typed, the field errors, and Save. Glue only: every rule is a plain
 * function in this folder. `save` does the actual saving (Create calls apiClient.createTrip; Edit
 * trip calls apiClient.updateTrip). `save` must only call the API: navigate after `submit()`
 * returns `ok: true`, never inside `save`, because a failure after the trip was saved (for example
 * in router.push) would unlock Save again and a retry would create a duplicate trip.
 *
 * Errors stay hidden until the first Save is tried (`submit` or `check`), then follow the form
 * live. A tap on Save while a save is running, or after it succeeded, is ignored. Messages about
 * activities are always shown at the form's own rows, also when `prepare` left some out.
 */
export function useTripForm<T>(
  save: (trip: Trip) => Promise<T>,
  options: TripFormOptions = {},
) {
  const { initial, today, edit, prepare } = options;
  const [state, dispatchForm] = useReducer(
    formReducer,
    initial,
    (start) => start ?? emptyForm(),
  );
  const [showErrors, setShowErrors] = useState(false);
  const [serverErrors, setServerErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [phase, setPhase] = useState<SavePhase>("idle");
  // The ref answers "may a save start?" at once, even before React has re-rendered.
  const phaseRef = useRef<SavePhase>("idle");

  function changePhase(next: SavePhase) {
    phaseRef.current = next;
    setPhase(next);
  }

  // Any change makes the server's old messages (field and general) stale.
  function dispatch(action: TripFormAction) {
    setServerErrors({});
    setFormError(null);
    dispatchForm(action);
  }

  const checked = prepare ? prepare(state) : state;
  const toFormRows = (errors: FieldErrors) =>
    remapActivityErrors(errors, keysOf(checked), keysOf(state));
  const validation = validateTripForm(checked, today ?? todayIso(), edit);
  const errors: FieldErrors = showErrors
    ? {
        ...serverErrors,
        ...(validation.ok ? {} : toFormRows(validation.errors)),
      }
    : {};

  /** Shows the errors, like a Save tap, and says whether the form could be saved. Saves nothing. */
  function check(): boolean {
    setShowErrors(true);
    return validation.ok;
  }

  async function submit(): Promise<SubmitResult<T>> {
    setShowErrors(true);
    if (!validation.ok) return { ok: false };
    if (!mayStartSave(phaseRef.current)) return { ok: false };
    setFormError(null);
    changePhase("saving");
    try {
      const value = await save(validation.trip);
      changePhase(phaseAfterSave(true));
      return { ok: true, value };
    } catch (error) {
      const failure = describeSaveError(error);
      setServerErrors(toFormRows(failure.fieldErrors));
      setFormError(failure.formError === "" ? null : failure.formError);
      changePhase(phaseAfterSave(false));
      return { ok: false };
    }
  }

  // `saved` stays true after a successful save: the screen is leaving, and a second Save would
  // create a duplicate trip.
  return {
    state,
    dispatch,
    errors,
    formError,
    saving: phase === "saving",
    saved: phase === "saved",
    check,
    submit,
  };
}
