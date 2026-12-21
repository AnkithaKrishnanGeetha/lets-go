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
