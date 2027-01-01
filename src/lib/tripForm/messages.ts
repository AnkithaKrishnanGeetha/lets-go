// Texts the form shows for cases the shared schemas do not word (REQ-1.4 only words some of them).
// Everything the schemas already say (end before start, 14 days, 10 people, ...) is used as it is.
export const formMessages = {
  adults: "Enter the number of adults (1–10)",
  tooManyPeople: "A group can have up to 10 people",
  childAge: "Enter an age from 0 to 17",
  date: "Choose a date",
  startTooFarBack: "The start date can't be more than 14 days in the past",
  activityDay: "Choose a day",
  activityPlace: "Choose a place from the list, or clear the box",
  googleNote: "What you type here is sent to Google to find places.",
  saveFailed: "We couldn't save your trip. Please try again.",
  // REQ-1.6: asked before saving shorter trip dates. "1 activity", never "1 activities".
  removedDays: (count: number) =>
    `${count} ${count === 1 ? "activity" : "activities"} on removed days will be deleted. Continue?`,
  // REQ-1.6: shown before saving a new destination; the activities are kept (decision log #47).
  destinationNote:
    "Activity places may no longer match the new destination. Please check your activities.",
  tripSaved: "Trip saved",
  // Edit trip loads the trip fresh before showing the form (review D1).
  loadFailed: "We couldn't load your trip. Please try again.",
} as const;
