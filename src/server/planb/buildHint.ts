import "server-only";
import type { Option } from "@/shared/option";

const INDOOR_CATEGORIES = [
  "museum",
  "cinema",
  "cafe",
  "aquarium",
  "shopping_centre",
  "indoor_play",
  "spa",
  "pharmacy",
  "clinic",
];
const OUTDOOR_CATEGORIES = ["park"];

function label(category: string): string {
  if (INDOOR_CATEGORIES.includes(category)) return "Indoor";
  if (OUTDOOR_CATEGORIES.includes(category)) return "Outdoor";
  return category.charAt(0).toUpperCase() + category.slice(1);
}

/** One-line "suitable for" hint, built only from the option's own facts, e.g. "Indoor · 12 min away · open until 18:00". */
export function buildHint(
  option: Pick<Option, "category" | "travelMinutes" | "openingHoursToday">,
): string {
  const open = option.openingHoursToday;
  // 00:00 to 00:00 is how Google describes a place that is open all day (real data: city parks).
  const allDay = open?.opensAt === "00:00" && open.closesAt === "00:00";
  const hours = !open
    ? "opening hours unknown"
    : allDay
      ? "open 24 hours"
      : `open until ${open.closesAt}`;
  return `${label(option.category)} · ${option.travelMinutes} min away · ${hours}`;
}
