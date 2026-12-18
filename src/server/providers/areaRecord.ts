import "server-only";

export type AddressComponent = {
  longText: string;
  shortText?: string;
  types: string[];
};

/** Component types that name a town or district (not a street, a number or a country). */
const AREA_TYPES = [
  "locality",
  "postal_town",
  "sublocality",
  "sublocality_level_1",
  "sublocality_level_2",
  "neighborhood",
];

function normalise(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * A "generic area record" is a place whose name is only the town or district name of its own
 * address, e.g. a place called "Heidelberg" whose address has the locality "Heidelberg" and the
 * district "Altstadt". It is not a real destination (decision log #25).
 * Uses Google's structured address components, so a street name ("Broadway") never counts as a town.
 * Without components we cannot tell, so the place stays.
 */
export function isAreaRecord(
  name: string,
  addressComponents: AddressComponent[] | undefined,
): boolean {
  if (!addressComponents) return false;
  const wanted = normalise(name);
  if (!wanted) return false;
  return addressComponents.some(
    (component) =>
      component.types.some((type) => AREA_TYPES.includes(type)) &&
      [component.longText, component.shortText]
        .filter((text): text is string => !!text)
        .some((text) => normalise(text) === wanted),
  );
}
