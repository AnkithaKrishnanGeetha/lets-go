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
  somethingChanged: "Something changed?",
  comingSoon: "Coming soon",
  weatherUnavailable: "Weather unavailable",
  weatherLoading: "Loading weather…",
  tooFar: "Forecast available closer to the date",
  rainLikely: "Rain likely",
} as const;
