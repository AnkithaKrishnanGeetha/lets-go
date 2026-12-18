import "server-only";
import { traced } from "@/server/logging/traced";
import type { Option } from "@/shared/option";
import type { Situation } from "@/shared/situation";
import { RAIN_LIKELY_FROM_PERCENT } from "../providers/rainLikely";
import { buildHint } from "./buildHint";
import { preferredCategories } from "./preferredCategories";
import { isOfferedFor } from "./restrictedCategories";

const MAX_OPTIONS = 3;

/** Lower is better: the number of the tier (0 = first). Categories in no tier rank after all tiers. */
function categoryRank(option: Option, tiers: string[][]): number {
  const index = tiers.findIndex((tier) => tier.includes(option.category));
  return index === -1 ? tiers.length : index;
}

/**
 * Rule-based picker (decision 22). Takes options that already passed the code checks and picks 2-3:
 * preferred category (by tier) first, then known opening hours, then shortest travel time.
 * It never changes a fact or a check result, only the order and the hint (`suitableFor`).
 * Later, the AI picker uses this as its fallback.
 */
export const pickOptions = traced(
  "planb/pickOptions.ts",
  "pickOptions",
  (situation: Situation, options: Option[]): Option[] => {
    const type = situation.disruption.type;
    return options
      .filter((option) => isOfferedFor(option.category, type))
      .map((option) => {
        // "park" is only a preferred place for Tired when no rain is likely (REQ-2.3).
        const rainLikely =
          (option.weather?.precipitationProbability ?? 0) >=
          RAIN_LIKELY_FROM_PERCENT;
        const tiers =
          type === "tired" && rainLikely
            ? preferredCategories.tired.map((tier) =>
                tier.filter((c) => c !== "park"),
              )
            : preferredCategories[type];
        return { option, rank: categoryRank(option, tiers) };
      })
      .sort(
        (a, b) =>
          a.rank - b.rank ||
          Number(a.option.openingHoursToday === null) -
            Number(b.option.openingHoursToday === null) ||
          a.option.travelMinutes - b.option.travelMinutes ||
          a.option.placeId.localeCompare(b.option.placeId),
      )
      .slice(0, MAX_OPTIONS)
      .map(({ option }) => ({ ...option, suitableFor: buildHint(option) }));
  },
);
