import "server-only";
import { randomUUID } from "node:crypto";
import { traced } from "@/server/logging/traced";
import { optionSchema, type Option } from "@/shared/option";
import type { Situation } from "@/shared/situation";
import { buildHint } from "./buildHint";
import { checkGroupFit } from "./checkGroupFit";
import { checkOpen } from "./checkOpen";
import { checkReachable } from "./checkReachable";
import { checkTimeWindow } from "./checkTimeWindow";
import { getDeadline } from "./getDeadline";
import { pickOptions } from "./pickOptions";
import { toMinutes } from "./time";
import type { PlanBProviders } from "./types";

/**
 * Plan B engine: situation in, checked options out.
 * Code checks the facts, then the rule-based picker chooses 2-3 options (task 6).
 */
export const getPlanB = traced(
  "planb/getPlanB.ts",
  "getPlanB",
  async (
    situation: Situation,
    providers: PlanBProviders,
  ): Promise<Option[]> => {
    // Places and weather are independent, so they run in parallel.
    // A weather failure (async or thrown at once) must not break Plan B.
    const [foundCandidates, weather] = await Promise.all([
      providers.findCandidates(situation),
      (async () =>
        providers.getWeatherNow(
          situation.location,
          situation.now.day,
          situation.now.time,
        ))().catch(() => null),
    ]);
    // The same place must not appear twice, even if a provider lists it twice.
    // Places the traveller has already seen in this session are dropped before the checks and
    // the picker, so "Show other options" can still fill 2-3 new options (REQ-2.5).
    const excluded = new Set(situation.excludedPlaceIds);
    const candidates = [
      ...new Map(
        foundCandidates
          .filter((c) => !excluded.has(c.placeId))
          .map((c) => [c.placeId, c]),
      ).values(),
    ];
    if (candidates.length === 0) return [];

    // One route matrix call for all candidates.
    const travelMinutesById = await providers.getTravelMinutes(
      situation.location,
      candidates,
      situation.transport,
    );

    const deadline = getDeadline(situation);
    const nowMinutes = toMinutes(situation.now.time);
    const options: Option[] = [];

    for (const candidate of candidates) {
      const rawTravelMinutes = travelMinutesById.get(candidate.placeId);
      // No route found, or unusable data from the provider.
      if (
        rawTravelMinutes === undefined ||
        !Number.isFinite(rawTravelMinutes) ||
        rawTravelMinutes < 0
      ) {
        continue;
      }
      const travelMinutes = Math.ceil(rawTravelMinutes); // whole minutes, never too optimistic
      const arrivalMinutes = nowMinutes + travelMinutes;

      const checks = {
        open: checkOpen(candidate.openingHoursToday, arrivalMinutes),
        reachable: checkReachable(travelMinutes, situation.disruption.type),
        groupFit: checkGroupFit(
          candidate.category,
          situation.group.childrenAges,
        ),
        timeWindow: checkTimeWindow(arrivalMinutes, deadline),
      };
      if (Object.values(checks).includes("failed")) continue;

      options.push(
        optionSchema.parse({
          id: randomUUID(),
          placeId: candidate.placeId,
          name: candidate.name,
          category: candidate.category,
          location: candidate.location,
          travelMinutes,
          openingHoursToday: candidate.openingHoursToday,
          weather,
          // Needed because the schema wants a hint; pickOptions writes the final one with the same buildHint.
          suitableFor: buildHint({
            category: candidate.category,
            travelMinutes,
            openingHoursToday: candidate.openingHoursToday,
          }),
          beforeTime: deadline,
          checks,
        }),
      );
    }

    return pickOptions(situation, options);
  },
);
