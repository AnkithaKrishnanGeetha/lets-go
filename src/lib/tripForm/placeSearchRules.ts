import { ApiClientError } from "@/lib/apiClient";
import {
  DESTINATION_QUERY_MAX,
  DESTINATION_QUERY_MIN,
} from "@/shared/placesApi";

/** Wait this long after the last keystroke before asking the server. */
export const SEARCH_DELAY_MS = 300;

/** The text to search for, or null when it is too short or too long to search. */
export function searchTextFor(typed: string): string | null {
  const text = typed.trim();
  if (
    text.length < DESTINATION_QUERY_MIN ||
    text.length > DESTINATION_QUERY_MAX
  ) {
    return null;
  }
  return text;
}

const FAILED_MESSAGE = "We couldn't search for places. Please try again.";

/**
 * What to tell the user when a place search fails. Too many searches (429, code "rate_limited")
 * gets the server's own message, which says to wait a moment; anything else stays generic.
 */
export function searchFailureMessage(error: unknown): string {
  if (
    error instanceof ApiClientError &&
    error.status === 429 &&
    error.code === "rate_limited"
  ) {
    return error.message;
  }
  return FAILED_MESSAGE;
}
