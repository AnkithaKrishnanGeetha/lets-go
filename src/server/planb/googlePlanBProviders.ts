import "server-only";
import { newRequestId, withRequestId } from "@/server/logging/requestContext";
import { traced } from "@/server/logging/traced";
import { getTravelMinutes } from "@/server/providers/routes";
import { getWeatherNow } from "@/server/providers/weather";
import { searchPlaces } from "@/server/providers/places";
import type { Candidate } from "@/shared/candidate";
import type { Situation } from "@/shared/situation";
import { googleTypesFor } from "./disruptionCategories";
import { maxDistanceKm, preFilterCandidates } from "./preFilter";
import type { PlanBProviders } from "./types";

const MAX_RADIUS_METERS = 50_000; // Google's limit for Nearby Search

const findCandidates = traced(
  "planb/googlePlanBProviders.ts",
  "findCandidates",
  async (situation: Situation): Promise<Candidate[]> => {
    const radiusMeters = Math.min(
      Math.round(maxDistanceKm(situation) * 1000),
      MAX_RADIUS_METERS,
    );
    // One search per place type, all at the same time.
    const settled = await Promise.allSettled(
      googleTypesFor[situation.disruption.type].map((googleType) =>
        searchPlaces({
          center: situation.location,
          googleType,
          radiusMeters,
          now: situation.now,
        }),
      ),
    );
    // One failed search must not break Plan B; only if ALL fail is it an error ("Try again").
    // (Each failure is already logged with its file by `traced`.)
    const results = settled.flatMap((result) =>
      result.status === "fulfilled" ? [result.value] : [],
    );
    if (results.length === 0) {
      const firstFailure = settled.find((r) => r.status === "rejected");
      throw (firstFailure as PromiseRejectedResult).reason;
    }
    // The same place can match several types: keep it once, by place ID.
    const unique = [
      ...new Map(results.flat().map((c) => [c.placeId, c])).values(),
    ];
    return preFilterCandidates(unique, situation);
  },
);

/**
 * The real Plan B providers (Google Places + Routes). Weather comes from Open-Meteo (null = "Weather unavailable").
 * Everything logged while one of these runs carries the same request ID.
 */
export function createGoogleProviders(
  requestId: string = newRequestId(),
): PlanBProviders {
  return {
    findCandidates: (situation) =>
      withRequestId(requestId, () => findCandidates(situation)),
    getTravelMinutes: (origin, candidates, transport) =>
      withRequestId(requestId, () =>
        getTravelMinutes(origin, candidates, transport),
      ),
    getWeatherNow: (location, day, time) =>
      withRequestId(requestId, () => getWeatherNow(location, day, time)),
  };
}
