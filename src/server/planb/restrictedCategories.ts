import "server-only";
import type { DisruptionType } from "@/shared/common";

/**
 * Categories that are offered only for some disruptions (decision #28).
 * A category that is not listed here is offered for every disruption.
 * Medical places ("clinic") are for Sick only: a tired family is never sent to a doctor's practice.
 */
export const onlyOfferedFor: Record<string, DisruptionType[]> = {
  clinic: ["sick"],
};

/**
 * Disruptions that offer only certain categories (decision #28). Sick is quiet and close:
 * a bar or a spa is never offered, even if nothing else is left.
 */
export const onlyAllowedFor: Partial<Record<DisruptionType, string[]>> = {
  sick: ["pharmacy", "clinic", "cafe"],
};

export function isOfferedFor(category: string, type: DisruptionType): boolean {
  // Own keys only: an odd category name such as "constructor" must not match.
  const restrictedTo = Object.hasOwn(onlyOfferedFor, category)
    ? onlyOfferedFor[category]
    : undefined;
  if (restrictedTo && !restrictedTo.includes(type)) return false;
  const allowed = onlyAllowedFor[type];
  return !allowed || allowed.includes(category);
}
