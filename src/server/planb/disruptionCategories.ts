import "server-only";
import type { DisruptionType } from "@/shared/common";

/**
 * Google place types to search for each disruption (REQ-2.3 disruption rules).
 * Data only: choosing among the results is the picker's job (task 6).
 */
export const googleTypesFor: Record<DisruptionType, string[]> = {
  rain: [
    "museum",
    "movie_theater",
    "cafe",
    "aquarium",
    "shopping_mall",
    "indoor_playground",
  ],
  tired: ["cafe", "movie_theater", "spa", "park"],
  // Google has no urgent-care type: "hospital" covers emergency departments (decision #28).
  sick: ["cafe", "pharmacy", "hospital"],
  bored: [
    "museum",
    "park",
    "tourist_attraction",
    "historical_landmark",
    "movie_theater",
    "cafe",
  ],
  traffic: [
    "cafe",
    "park",
    "tourist_attraction",
    "historical_landmark",
    "museum",
  ],
  free_text: [
    "museum",
    "park",
    "cafe",
    "movie_theater",
    "tourist_attraction",
    "historical_landmark",
  ],
};
