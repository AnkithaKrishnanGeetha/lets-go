"use client";

import { useEffect, useState } from "react";
import { searchPlaces } from "@/lib/apiClient";
import {
  SEARCH_DELAY_MS,
  searchFailureMessage,
  searchTextFor,
} from "./placeSearchRules";
import type { PickedPlace } from "./formState";

type Answer = {
  text: string;
  places: PickedPlace[];
  message: string | null;
};

export type PlaceSearch = {
  places: PickedPlace[];
  loading: boolean;
  message: string | null;
};

const IDLE: PlaceSearch = { places: [], loading: false, message: null };

/**
 * Suggestions for what is typed in a place box. Glue only: the rules (when to search, how long to
 * wait) are in placeSearchRules.ts. A newer keystroke cancels the older search, and an answer is
 * only shown while it still belongs to the current text. Pass `enabled: false` while a place is
 * picked, so the list does not open again.
 */
export function usePlaceSearch(typed: string, enabled = true): PlaceSearch {
  const [answer, setAnswer] = useState<Answer | null>(null);
  const text = enabled ? searchTextFor(typed) : null;

  useEffect(() => {
    if (text === null) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      searchPlaces(text, controller.signal)
        .then((places) => {
          if (!controller.signal.aborted) {
            setAnswer({ text, places, message: null });
          }
        })
        .catch((error: unknown) => {
          if (controller.signal.aborted) return;
          setAnswer({
            text,
            places: [],
            message: searchFailureMessage(error),
          });
        });
    }, SEARCH_DELAY_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [text]);

  if (text === null) return IDLE;
  const current = answer?.text === text ? answer : null;
  return {
    places: current?.places ?? [],
    loading: current === null,
    message: current?.message ?? null,
  };
}
