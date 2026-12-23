import "server-only";
import type { Activity } from "@/shared/activity";
import type { PlanBRequest } from "@/shared/planBApi";
import type { Situation } from "@/shared/situation";
import type { Trip } from "@/shared/trip";

/**
 * The engine's input for one request. The group and the transport come from the saved trip, the
 * rest from the request. `dayActivities` is today's plan; `fixedCommitments` stays empty in the MVP.
 */
export function buildSituation(
  trip: Trip,
  request: PlanBRequest,
  affectedActivity: Activity | undefined,
  excludedPlaceIds: string[],
): Situation {
  return {
    group: trip.group,
    transport: trip.transport,
    disruption: request.disruption,
    now: request.now,
    location: request.location,
    ...(affectedActivity && { affectedActivity }),
    dayActivities: trip.activities.filter(
      (activity) => activity.day === request.now.day,
    ),
    fixedCommitments: [],
    excludedPlaceIds,
  };
}
