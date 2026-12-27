import "server-only";
import type { StoredTrip } from "@/server/db/tripQueries";
import { rowToTrip } from "@/server/db/rowToTrip";
import { log } from "@/server/logging/log";
import { hashToken } from "@/server/tokens/hashToken";
import type { GetTripResponse } from "@/shared/tripApi";

/**
 * The trip answer (GET and PATCH) from stored rows and the share token derived from the owner
 * token. The stored hash must be the hash of that share token. If not, SHARE_TOKEN_SECRET was
 * changed to another valid value: the owner still gets the trip, the share link is reported as
 * unavailable (null), and it is logged. Nothing is written. Links already sent keep working
 * (they are looked up by the stored hash).
 */
export function tripResponse(
  stored: StoredTrip,
  shareToken: string,
): GetTripResponse {
  const shareLinkMatches = hashToken(shareToken) === stored.trip.shareTokenHash;
  if (!shareLinkMatches) {
    log("error", "share_token_mismatch", {
      file: "trips/tripResponse.ts",
      function: "tripResponse",
    });
  }
  return {
    trip: rowToTrip(stored.trip, stored.activities),
    deleteAfter: stored.trip.deleteAfter,
    shareToken: shareLinkMatches ? shareToken : null,
  };
}
