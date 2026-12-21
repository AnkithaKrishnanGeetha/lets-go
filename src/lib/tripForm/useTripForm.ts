"use client";

import { useReducer, useRef, useState } from "react";
import type { Trip } from "@/shared/trip";
import type { FieldErrors } from "./fieldErrors";
import { emptyForm } from "./formState";
import { formReducer, type TripFormAction } from "./formReducer";
import { describeSaveError } from "./saveError";
import { mayStartSave, phaseAfterSave, type SavePhase } from "./saveGuard";
import { validateTripForm } from "./validateTripForm";

export type SubmitResult<T> = { ok: true; value: T } | { ok: false };

/**
 * The trip form: what the user typed, the field errors, and Save. Glue only: every rule is a plain
 * function in this folder. `save` does the actual saving (Create calls apiClient.createTrip; Edit
 * trip will pass its own). `save` must only call the API: navigate after `submit()` returns
 * `ok: true`, never inside `save`, because a failure after the trip was saved (for example in
 * router.push) would unlock Save again and a retry would create a duplicate trip.
 *
 * Errors stay hidden until the first Save is tried, then follow the form live. A tap on Save while
 * a save is running, or after it succeeded, is ignored.
 */
export function useTripForm<T>(save: (trip: Trip) => Promise<T>) {
  const [state, dispatchForm] = useReducer(formReducer, undefined, emptyForm);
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

  const validation = validateTripForm(state);
  const errors: FieldErrors = showErrors
    ? { ...serverErrors, ...(validation.ok ? {} : validation.errors) }
    : {};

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
      setServerErrors(failure.fieldErrors);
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
    submit,
  };
}
