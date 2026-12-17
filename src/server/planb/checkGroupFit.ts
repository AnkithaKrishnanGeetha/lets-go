import "server-only";
import type { CheckResult } from "@/shared/option";

const ADULT_ONLY_CATEGORIES = ["bar", "nightclub", "casino"];

/** With children in the group, adult-only categories fail (REQ-2.4, check 3). */
export function checkGroupFit(
  category: string,
  childrenAges: number[],
): CheckResult {
  const hasChildren = childrenAges.length > 0;
  // "night_club", "Night Club" and "nightclub" are the same category.
  const normalised = category.toLowerCase().replace(/[^a-z]/g, "");
  return hasChildren && ADULT_ONLY_CATEGORIES.includes(normalised)
    ? "failed"
    : "passed";
}
