import {
  Beer,
  Blocks,
  Castle,
  Clapperboard,
  Coffee,
  Dices,
  Fish,
  Flower2,
  Landmark,
  MapPin,
  Music,
  Pill,
  ShoppingBag,
  Stethoscope,
  Ticket,
  TreePine,
  UtensilsCrossed,
  type LucideIcon,
} from "lucide-react";

/** One icon per place category (src/server/providers/placeTypes.ts); anything else gets a pin. */
export const categoryIcons: Record<string, LucideIcon> = {
  museum: Landmark,
  cinema: Clapperboard,
  cafe: Coffee,
  aquarium: Fish,
  shopping_centre: ShoppingBag,
  indoor_play: Blocks,
  spa: Flower2,
  park: TreePine,
  historical: Castle,
  pharmacy: Pill,
  bar: Beer,
  nightclub: Music,
  casino: Dices,
  attraction: Ticket,
  restaurant: UtensilsCrossed,
  clinic: Stethoscope,
};

export const FALLBACK_CATEGORY_ICON: LucideIcon = MapPin;

/** The icon for a category, as a component (also used by tests). */
export function categoryIconFor(category: string): LucideIcon {
  return categoryIcons[category] ?? FALLBACK_CATEGORY_ICON;
}

/** A rounded teal tile with the category icon, at the top left of an option card (decorative). */
export function CategoryIcon({ category }: { category: string }) {
  // A lookup in a fixed table (not a function call), so React sees the same component every render.
  const Icon = categoryIcons[category] ?? FALLBACK_CATEGORY_ICON;
  return (
    <span
      aria-hidden
      data-category-icon={category}
      className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-teal-300/20 text-teal-300"
    >
      <Icon className="size-6" />
    </span>
  );
}
