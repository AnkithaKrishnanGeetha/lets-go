// Texts of the trip page that tests also check (REQ-4.1).
export const tripTexts = {
  notFound: "This trip doesn't exist or was deleted",
  backToStart: "Back to the start page",
  loading: "Loading your trip…",
  retry: "Try again",
} as const;

// Texts of the daily view that tests also check (REQ-3.1, 3.2).
export const dayTexts = {
  notFound: "This day isn't part of your trip",
  backToTrip: "Back to your trip",
  noPlans: "No plans yet. Need ideas?",
  changeOfPlan: "Change of plan?",
  weatherUnavailable: "Weather unavailable",
  weatherLoading: "Loading weather…",
  tooFar: "Forecast available closer to the date",
  rainLikely: "Rain likely",
  planBForRain: "Plan B for rain",
  planUpdated: "Plan updated. Your group sees it when they reload the link.",
  planUpdatedReload: "Plan updated. Reload the page to see it.",
} as const;

// Texts of the Plan B pop-up (REQ-2.1, 2.2, 2.3, 2.5).
export const planBTexts = {
  /** Only for screen readers: the pop-up shows no visible title (owner request, 23 Dec 2026). */
  title: "Change of plan?",
  close: "Close",
  reasons: [
    { type: "rain", label: "Rain" },
    { type: "tired", label: "Tired" },
    { type: "bored", label: "Bored" },
    { type: "sick", label: "Sick" },
    { type: "traffic", label: "Traffic" },
  ],
  freeTextLabel: "Or tell us what happened",
  freeTextPlaceholder: "e.g. The museum is closed",
  find: "Find Plan B",
  nextUp: (name: string, time: string | undefined) =>
    time ? `Next up: ${name}, ${time}` : `Next up: ${name}`,
  nothingNext: "Nothing planned next today.",
  locationTitle: "Where are you?",
  useMyLocation: "Use my location",
  locating: "Finding your location…",
  enterPlace: "Enter a place instead",
  placeLabel: "Place",
  locationFailed: "We couldn't get your location. Enter a place instead.",
  skip: (destination: string) => `Skip, use ${destination}`,
  locationDisclosure:
    "The location you choose is sent to Google (to find places and travel times) and to our weather provider (for the weather). It is not saved.",
  waiting: "Checking what's open nearby…",
  waitingDisclosure:
    "Your location (or your trip destination) is sent to Google and our weather provider to find places. It is not saved.",
  insteadOf: (name: string) => `Instead of: ${name}`,
  ideas: "Ideas for now",
  chooseThis: "Choose this",
  confirmTitle: "Choose this place?",
  confirmReminder: "Please check any booked activities yourself",
  /** REQ-2.6: the confirmation says exactly what the choice replaces, or that it is added. */
  confirmReplaces: (name: string, time?: string, place?: string) => {
    const details = [time, place].filter(Boolean).join(", ");
    return `This replaces ${name}${details ? ` (${details})` : ""}.`;
  },
  confirmAdds: "This is added to today's plan.",
  confirm: "Confirm",
  cancel: "Cancel",
  saving: "Saving…",
  showOther: "Show other options",
  changeReason: "Change reason",
  changeLocation: "Change location",
  earlier: "Earlier options",
  newer: "Back to newer options",
  backToOptions: "Back to my options",
  fewOptions: "Only a few options fit right now",
  none: "No suitable places found nearby",
  tryAgain: "Try again",
} as const;
