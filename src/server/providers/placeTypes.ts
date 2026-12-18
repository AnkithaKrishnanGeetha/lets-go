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
};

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
