import "server-only";
import type { ActivityType } from "@/shared/common";

// Our place categories (providers/placeTypes.ts) mapped to the activity type (REQ-2.6: "the new
// activity's type is set from the place category"). Anything not listed, such as "attraction"
// (could be either) or "place" (type unknown), stays "unknown" rather than guessing.
const TYPE_BY_CATEGORY: Record<string, ActivityType> = {
  park: "outdoor",
  historical: "outdoor",
  museum: "indoor",
  cinema: "indoor",
  cafe: "indoor",
  aquarium: "indoor",
  shopping_centre: "indoor",
  indoor_play: "indoor",
  spa: "indoor",
  pharmacy: "indoor",
  clinic: "indoor",
  restaurant: "indoor",
  bar: "indoor",
  nightclub: "indoor",
  casino: "indoor",
};

export function activityTypeForCategory(category: string): ActivityType {
  // Own keys only: an odd category name such as "constructor" must not match.
  return Object.hasOwn(TYPE_BY_CATEGORY, category)
    ? TYPE_BY_CATEGORY[category]
    : "unknown";
}
