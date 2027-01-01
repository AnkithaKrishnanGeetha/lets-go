import { dayNumber } from "@/shared/common";
import { editLimitMessages } from "@/shared/editLimits";
import { tripSchema, type Trip } from "@/shared/trip";
import { hasStarted, isLockedActivity } from "./editRules";
import { sortIssues, type FieldErrors } from "./fieldErrors";
import type { TripFormState } from "./formState";
import { formMessages } from "./messages";
import { startsTooFarInThePast, todayIso } from "./pastDates";
import { toTripCandidate, wholeNumber } from "./toTripCandidate";

/** Edit trip (REQ-1.6): the trip as stored, for the past-days rule. Absent on Create. */
export type EditContext = { stored: Trip };

export type ValidationResult =
  { ok: true; trip: Trip } | { ok: false; errors: FieldErrors };

// Checks only the form can word: empty boxes, text that is not a number, a place typed but not picked.
function formOnlyErrors(
  state: TripFormState,
  today: string,
  edit: EditContext | undefined,
): FieldErrors {
  const errors: FieldErrors = {};
  if (Number.isNaN(dayNumber(state.startDate))) {
    errors.startDate = formMessages.date;
  } else if (edit) {
    const startError = editStartError(state.startDate, edit.stored, today);
    if (startError) errors.startDate = startError;
  } else if (startsTooFarInThePast(state.startDate, today)) {
    errors.startDate = formMessages.startTooFarBack;
  }
  if (Number.isNaN(dayNumber(state.endDate))) {
    errors.endDate = formMessages.date;
  } else if (edit && state.endDate < today) {
    errors.endDate = editLimitMessages.endBeforeToday;
  }
  const adults = wholeNumber(state.adults);
  if (adults === null) errors.adults = formMessages.adults;
  else if (adults > 10) errors.adults = formMessages.tooManyPeople;
  state.childAges.forEach((age, i) => {
    const value = wholeNumber(age);
    if (value === null || value > 17) {
      errors[`childAges.${i}`] = formMessages.childAge;
    }
  });
  state.activities.forEach((activity, i) => {
    if (Number.isNaN(dayNumber(activity.day))) {
      errors[`activities.${i}.day`] = formMessages.activityDay;
    } else if (
      edit &&
      activity.day < today &&
      !isLockedActivity(activity, edit.stored, today)
    ) {
      errors[`activities.${i}.day`] = editLimitMessages.addedOnPastDay;
    }
    if (activity.place === null && activity.placeText.trim() !== "") {
      errors[`activities.${i}.place`] = formMessages.activityPlace;
    }
  });
  return errors;
}

/**
 * Edit trip's start-date rule, which replaces "not more than 14 days in the past" (REQ-1.6):
 * once the trip has started the start date stays as stored; before that it can't be before today.
 */
function editStartError(
  startDate: string,
  stored: Trip,
  today: string,
): string | null {
  if (hasStarted(stored, today)) {
    return startDate === stored.startDate
      ? null
      : editLimitMessages.startLocked;
  }
  return startDate < today ? editLimitMessages.startBeforeToday : null;
}

/**
 * Checks the whole form. The form's own wording comes first; the shared trip schema (the same one
 * the server uses) adds everything else, with its messages unchanged. One message per field.
 * With `edit` (Edit trip) the past-days rule applies instead of the 14-days-in-the-past rule.
 */
export function validateTripForm(
  state: TripFormState,
  today: string = todayIso(),
  edit?: EditContext,
): ValidationResult {
  const errors = formOnlyErrors(state, today, edit);
  const parsed = tripSchema.safeParse(toTripCandidate(state));
  if (parsed.success && Object.keys(errors).length === 0) {
    return { ok: true, trip: parsed.data };
  }
  if (!parsed.success) {
    const { fieldErrors } = sortIssues(
      parsed.error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    );
    for (const [key, message] of Object.entries(fieldErrors)) {
      if (!(key in errors)) errors[key] = message;
    }
  }
  return { ok: false, errors };
}
