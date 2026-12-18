import "server-only";
import type { DisruptionType } from "@/shared/common";

/**
 * Preferred place categories per disruption, as tiers: every place in tier 1 ranks before every place
 * in tier 2, and so on. Inside one tier the picker only looks at opening hours and travel time
 * (REQ-2.3 disruption rules, decision 26). These are our own category names (see
 * `providers/placeTypes.ts`), not Google types. Places in other categories are not dropped:
 * they rank after all tiers.
 */
const sightsFirst = [
  ["historical", "attraction", "park"],
  ["museum", "cafe", "cinema"],
];

export const preferredCategories: Record<DisruptionType, string[][]> = {
  rain: [
    ["museum", "cinema", "cafe", "indoor_play", "aquarium", "shopping_centre"],
  ],
  // "park" is removed by the picker when rain is likely.
  tired: [["cafe", "cinema", "spa", "park"]],
  sick: [["pharmacy", "clinic"], ["cafe"]],
  bored: sightsFirst,
  traffic: sightsFirst,
  // Treated like Bored in the MVP (decision 26).
  free_text: sightsFirst,
};
