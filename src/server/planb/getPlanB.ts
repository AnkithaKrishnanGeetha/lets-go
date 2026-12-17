import "server-only";
import { randomUUID } from "node:crypto";
import { optionSchema, type Option } from "@/shared/option";
import type { Situation } from "@/shared/situation";
import { checkGroupFit } from "./checkGroupFit";
import { checkOpen } from "./checkOpen";
import { checkReachable } from "./checkReachable";
import { checkTimeWindow } from "./checkTimeWindow";
import { getDeadline } from "./getDeadline";
import { toMinutes } from "./time";
import type { PlanBProviders } from "./types";

const MAX_OPTIONS = 3;

/**
 * Plan B engine: situation in, checked options out.
 * Task 3 uses a stand-in pick (shortest travel time first); the rule-based picker replaces it in task 6.
 */
export async function getPlanB(
  situation: Situation,
  providers: PlanBProviders,
): Promise<Option[]> {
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
  const candidates = [
    ...new Map(foundCandidates.map((c) => [c.placeId, c])).values(),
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
      groupFit: checkGroupFit(candidate.category, situation.group.childrenAges),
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
        suitableFor: `${candidate.category} · ${travelMinutes} min away`,
        beforeTime: deadline,
        checks,
      }),
    );
  }

  return options
    .sort((a, b) => a.travelMinutes - b.travelMinutes)
    .slice(0, MAX_OPTIONS);
}
