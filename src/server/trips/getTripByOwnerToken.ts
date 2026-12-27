import "server-only";
import { traced } from "@/server/logging/traced";
import { deriveShareToken } from "@/server/tokens/deriveShareToken";
import { findTripByOwnerToken } from "@/server/tokens/findTripByOwnerToken";
import { isWellFormedToken } from "@/server/tokens/isWellFormedToken";
import type { GetTripResponse } from "@/shared/tripApi";
import { tripResponse } from "./tripResponse";

/**
 * Finds a trip by the owner token from the link. Returns null when there is no such
 * trip, so the route can answer "not found". A token that is not shaped like ours is
 * refused straight away, without hashing it or asking the database.
 * If the share token no longer matches the stored hash (SHARE_TOKEN_SECRET was changed to
 * another valid value), the trip is still returned with shareToken null and the problem is
 * logged. A missing or invalid secret throws instead (saving a trip fails too).
 */
export const getTripByOwnerToken = traced(
  "trips/getTripByOwnerToken.ts",
  "getTripByOwnerToken",
  async (ownerToken: string): Promise<GetTripResponse | null> => {
    if (!isWellFormedToken(ownerToken)) return null;

    // Derived first: a missing or too short SHARE_TOKEN_SECRET fails before any database work.
    const shareToken = deriveShareToken(ownerToken);

    const stored = await findTripByOwnerToken(ownerToken);
    if (!stored) return null;

    return tripResponse(stored, shareToken);
  },
);
