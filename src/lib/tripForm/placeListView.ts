import { searchTextFor } from "./placeSearchRules";
import type { PlaceSearch } from "./usePlaceSearch";

export type PlaceListView =
  | { kind: "closed" }
  | { kind: "searching" }
  | { kind: "message"; text: string }
  | { kind: "empty" }
  | { kind: "options" };

/** What is shown under a place box. "Nothing found" only appears for text that was really searched. */
export function placeListView(input: {
  value: string;
  picked: boolean;
  disabled: boolean;
  dismissed: boolean;
  search: PlaceSearch;
}): PlaceListView {
  const { value, picked, disabled, dismissed, search } = input;
  if (picked || disabled || dismissed || searchTextFor(value) === null) {
    return { kind: "closed" };
  }
  if (search.message) return { kind: "message", text: search.message };
  if (search.loading) return { kind: "searching" };
  if (search.places.length === 0) return { kind: "empty" };
  return { kind: "options" };
}
