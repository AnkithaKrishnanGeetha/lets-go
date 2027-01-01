import type { Trip } from "@/shared/trip";
import type { ActivityForm, TripFormState } from "./formState";
import { formMessages } from "./messages";
import {
  countActivitiesOnRemovedDays,
  isOnRemovedDay,
  removedDaysWarning,
} from "./removedDays";
import { tripDays } from "./tripDays";

// Edit trip's screen rules (REQ-1.6, decision log #45 and #47). `today` is the device's date
// (YYYY-MM-DD, so dates compare correctly as text; limitation F20). The server checks the
// past-days rule again (checkEditLimits); these rules only shape what the screen offers.

/**
 * True for an activity the trip had stored on a day before today: shown, but it can't be changed
 * or removed. Decided from the stored trip, not from the form, so a row can never become locked
 * (or unlocked) by what is typed. Today's activities stay editable.
 */
export function isLockedActivity(
  activity: Pick<ActivityForm, "id">,
  stored: Trip,
  today: string,
): boolean {
  if (activity.id === undefined) return false;
  return stored.activities.some((a) => a.id === activity.id && a.day < today);
}

/** True once the stored trip has started (its start date is before today): the start is locked. */
export function hasStarted(stored: Trip, today: string): boolean {
  return stored.startDate < today;
}

/** The days an editable activity may be put on: the trip days from today on. */
export function editableDays(
  startDate: string,
  endDate: string,
  today: string,
): string[] {
  return tripDays(startDate, endDate).filter((day) => day >= today);
}

/**
 * The form without the activities on days the new dates no longer cover. What is checked and
 * saved after "Continue" in the removed-days question, so those activities never block Save with
 * "Activity day must be within the trip dates".
 */
export function withoutRemovedDays(state: TripFormState): TripFormState {
  return {
    ...state,
    activities: state.activities.filter(
      (activity) =>
        !isOnRemovedDay(activity.day, state.startDate, state.endDate),
    ),
  };
}

/**
 * What the dialog before saving says, in this order: the removed-days question (when activities
 * would be deleted) and the destination note (when another place was picked). Empty: save at once.
 */
export function saveNotes(stored: Trip, state: TripFormState): string[] {
  const notes: string[] = [];
  const removed = countActivitiesOnRemovedDays(
    state.activities,
    state.startDate,
    state.endDate,
  );
  if (removed > 0) notes.push(removedDaysWarning(removed));
  if (
    state.destination !== null &&
    state.destination.placeId !== stored.destination.placeId
  ) {
    notes.push(formMessages.destinationNote);
  }
  return notes;
}
