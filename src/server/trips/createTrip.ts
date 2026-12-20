import "server-only";
import { insertTripWithActivities } from "@/server/db/tripQueries";
import { traced } from "@/server/logging/traced";
import { createToken } from "@/server/tokens/createToken";
import { deriveShareToken } from "@/server/tokens/deriveShareToken";
import { hashToken } from "@/server/tokens/hashToken";
import type { CreateTripRequest, CreateTripResponse } from "@/shared/tripApi";
import { computeDeleteAfter } from "./computeDeleteAfter";
import { tripToRows } from "./tripToRows";

/**
 * Saves a trip (already checked by the route with createTripRequestSchema) and
 * returns the two private tokens. Only their hashes are stored. Nothing about the
 * trip or the tokens is logged.
 */
export const createTrip = traced(
  "trips/createTrip.ts",
  "createTrip",
  async (trip: CreateTripRequest): Promise<CreateTripResponse> => {
    const owner = createToken();
    const shareToken = deriveShareToken(owner.token);

    const { tripRow, activityRows } = tripToRows(trip, {
      ownerTokenHash: owner.hash,
      shareTokenHash: hashToken(shareToken),
      deleteAfter: computeDeleteAfter(trip.endDate, trip.autoDeleteAfterTrip),
    });
    await insertTripWithActivities(tripRow, activityRows);

    return { ownerToken: owner.token, shareToken };
  },
);
