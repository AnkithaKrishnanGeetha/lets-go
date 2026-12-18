import "server-only";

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
 * address, e.g. a place called "Heidelberg" at "Fahrtgasse 18, 69117 Heidelberg-Altstadt".
 * It is not a real destination (decision log #25). Without an address we cannot tell, so it stays.
 */
export function isAreaRecord(
  name: string,
  formattedAddress: string | undefined,
): boolean {
  if (!formattedAddress) return false;
  const wanted = normalise(name);
  if (!wanted) return false;
  for (const part of formattedAddress.split(",")) {
    // The part with the postal code holds the town: "69117 Heidelberg-Altstadt".
    const match = /^\s*\d{4,5}\s+(.+)$/.exec(part);
    if (!match) continue;
    const town = match[1];
    const names = [town, ...town.split("-")].map(normalise);
    if (names.includes(wanted)) return true;
  }
  return false;
}
