import "server-only";
import { log } from "@/server/logging/log";
import type { Candidate } from "@/shared/candidate";
import type { LatLng, Transport } from "@/shared/common";
import type { Situation } from "@/shared/situation";
import { checkOpen } from "./checkOpen";
import { maxTravelMinutes } from "./disruptionRules";
import { toMinutes } from "./time";

/** Generous top speeds, so a straight line never wrongly drops a place that is really reachable. */
const MAX_SPEED_KM_PER_HOUR: Record<Transport, number> = {
  walking_public_transport: 6,
  car: 90,
};

export function distanceKm(a: LatLng, b: LatLng): number {
  const toRad = (degrees: number) => (degrees * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/** Farthest straight-line distance (km) a traveller could cover within the disruption's limit. */
export function maxDistanceKm(situation: Situation): number {
  return (
    (maxTravelMinutes[situation.disruption.type] / 60) *
    MAX_SPEED_KM_PER_HOUR[situation.transport]
  );
}

/**
 * Cheap checks in code BEFORE asking Google for travel times (build rules §7.4):
 * drops places too far away in a straight line, and places that cannot be open
 * long enough for any arrival within the travel-time limit. Unknown hours are kept.
 */
export function preFilterCandidates(
  candidates: Candidate[],
  situation: Situation,
): Candidate[] {
  const limit = maxTravelMinutes[situation.disruption.type];
  const maxKm = maxDistanceKm(situation);
  const now = toMinutes(situation.now.time);

  const kept = candidates.filter((candidate) => {
    if (distanceKm(situation.location, candidate.location) > maxKm) {
      return false;
    }
    for (let travel = 0; travel <= limit; travel++) {
      if (checkOpen(candidate.openingHoursToday, now + travel) !== "failed") {
        return true;
      }
    }
    return false;
  });
  log("info", "planb.prefilter", {
    countIn: candidates.length,
    countOut: kept.length,
  });
  return kept;
}
