import "server-only";

/**
 * Google place type -> our category name.
 * `bar`, `nightclub` and `casino` must match the names `checkGroupFit` excludes for children.
 */
const CATEGORY_BY_GOOGLE_TYPE: Record<string, string> = {
  museum: "museum",
  movie_theater: "cinema",
  cafe: "cafe",
  coffee_shop: "cafe",
  aquarium: "aquarium",
  shopping_mall: "shopping_centre",
  indoor_playground: "indoor_play",
  spa: "spa",
  park: "park",
  state_park: "park",
  national_park: "park",
  dog_park: "park",
  garden: "park",
  botanical_garden: "park",
  historical_landmark: "historical",
  historical_place: "historical",
  castle: "historical",
  pharmacy: "pharmacy",
  bar: "bar",
  night_club: "nightclub",
  casino: "casino",
  tourist_attraction: "attraction",
  restaurant: "restaurant",
  // Medical places are "clinic" so that a practice Google also lists as a spa is never a "spa"
  // (real data: a dermatology practice). The picker offers "clinic" for Sick only (decision #28).
  hospital: "clinic",
  doctor: "clinic",
  dermatologist: "clinic",
  dentist: "clinic",
  dental_clinic: "clinic",
  medical_lab: "clinic",
  physiotherapist: "clinic",
};

/** The categories `checkGroupFit` excludes when children are in the group. */
const ADULT_ONLY_CATEGORIES = ["bar", "nightclub", "casino"];

/**
 * Cafés and restaurants often list `bar` as a side type (Café Extrablatt, a brunch café with a bar).
 * For them the main type says what the place is, so a side `bar` is tolerated; a side night club or
 * casino is not.
 */
const FOOD_PRIMARY_TYPES = ["cafe", "coffee_shop", "restaurant"];

/** Used when Google gives no type we know. The place is still shown. */
export const FALLBACK_CATEGORY = "place";

export function categoryFromGoogle(
  primaryType: string | undefined,
  types: string[] | undefined,
): string {
  // Google's text is untrusted: only our own keys count ("constructor" must not match).
  const known = (type: string) =>
    Object.hasOwn(CATEGORY_BY_GOOGLE_TYPE, type)
      ? CATEGORY_BY_GOOGLE_TYPE[type]
      : undefined;
  if (primaryType && known(primaryType)) {
    const primaryCategory = known(primaryType)!;
    if (ADULT_ONLY_CATEGORIES.includes(primaryCategory)) return primaryCategory;
  }
  // An adult-only type anywhere beats the main type, so mixed places (an attraction that is also a
  // night club) cannot pass the child check as something else. Exception: see FOOD_PRIMARY_TYPES.
  const foodVenue = !!primaryType && FOOD_PRIMARY_TYPES.includes(primaryType);
  const adultOnly = (types ?? [])
    .map(known)
    .find(
      (category) =>
        category !== undefined &&
        ADULT_ONLY_CATEGORIES.includes(category) &&
        !(foodVenue && category === "bar"),
    );
  if (adultOnly) return adultOnly;
  // A medical type anywhere means "clinic", whatever leisure type Google lists next to it (a practice
  // listed as a spa). Exceptions: a pharmacy type anywhere keeps it a pharmacy, and a place whose MAIN
  // type is a café or restaurant keeps its category (like the bar rule above).
  const all = [primaryType, ...(types ?? [])];
  if (all.some((type) => !!type && known(type) === "clinic") && !foodVenue) {
    return all.some((type) => !!type && known(type) === "pharmacy")
      ? "pharmacy"
      : "clinic";
  }
  if (primaryType && known(primaryType)) return known(primaryType)!;
  // "attraction" is the general label, so a more specific type wins: a city park that Google also
  // calls a tourist attraction is a park (real data: Bismarckplatz City Park).
  const fromTypes = (types ?? []).map(known).filter((c) => c !== undefined);
  return (
    fromTypes.find((category) => category !== "attraction") ??
    fromTypes[0] ??
    FALLBACK_CATEGORY
  );
}
