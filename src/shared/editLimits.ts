/**
 * The refusals of Edit trip's past-days rule (REQ-1.6, decision log #45). One wording for both
 * sides: the server's check (`src/server/trips/checkEditLimits.ts`) sends them, and the edit form
 * uses the same texts for its own checks and shows the server's refusals as they are (B-45).
 */
export const editLimitMessages = {
  tripEnded: "This trip has ended and can't be edited",
  startLocked: "The start date can't be changed once the trip has started",
  startBeforeToday: "The start date can't be before today",
  endBeforeToday: "The end date can't be before today",
  pastChanged: "Activities on past days can't be changed",
  pastDeleted: "Activities on past days can't be deleted",
  addedOnPastDay: "Activities can't be added to past days",
} as const;
