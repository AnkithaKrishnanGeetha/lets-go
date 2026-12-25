import "server-only";
import {
  findTripByOwnerTokenHash,
  type StoredTrip,
} from "@/server/db/tripQueries";
import { hashToken } from "./hashToken";
import { isWellFormedToken } from "./isWellFormedToken";

/**
 * The stored trip behind an owner token, or null when there is none. The one place that knows how
 * an owner token is checked: a token not shaped like ours is refused without hashing it or asking
 * the database, and the database only ever sees the token's hash (CLAUDE.md §5.4).
 */
export async function findTripByOwnerToken(
  ownerToken: string,
): Promise<StoredTrip | null> {
  if (!isWellFormedToken(ownerToken)) return null;
  return findTripByOwnerTokenHash(hashToken(ownerToken));
}
