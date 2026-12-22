import "server-only";
import { findTripByOwnerTokenHash } from "@/server/db/tripQueries";
import { log } from "@/server/logging/log";
import { traced } from "@/server/logging/traced";
import { deriveShareToken } from "@/server/tokens/deriveShareToken";
import { hashToken } from "@/server/tokens/hashToken";
import { isWellFormedToken } from "@/server/tokens/isWellFormedToken";
import type { GetTripResponse } from "@/shared/tripApi";
import { rowToTrip } from "@/server/db/rowToTrip";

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

    const stored = await findTripByOwnerTokenHash(hashToken(ownerToken));
    if (!stored) return null;

    // The stored hash must be the hash of the share token we just derived. If not, the
    // secret was changed to another valid value: the owner still gets the trip, the share
    // link is reported as unavailable, and we log it. Nothing is written. Links already sent
    // keep working (they are looked up by the stored hash).
    const shareLinkMatches =
      hashToken(shareToken) === stored.trip.shareTokenHash;
    if (!shareLinkMatches) {
      log("error", "share_token_mismatch", {
        file: "trips/getTripByOwnerToken.ts",
        function: "getTripByOwnerToken",
      });
    }

    return {
      trip: rowToTrip(stored.trip, stored.activities),
      deleteAfter: stored.trip.deleteAfter,
      shareToken: shareLinkMatches ? shareToken : null,
    };
  },
);
