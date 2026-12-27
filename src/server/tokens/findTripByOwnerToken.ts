import "server-only";
import {
  editTripByOwnerTokenHash,
  findTripByOwnerTokenHash,
  type EditDecision,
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

/**
 * Edits the trip behind an owner token (REQ-1.6): the same token check as above, then
 * editTripByOwnerTokenHash (one locked transaction). Null when there is no such trip.
 */
export async function editTripByOwnerToken<R>(
  ownerToken: string,
  decide: (stored: StoredTrip) => EditDecision<R>,
): Promise<{ kind: "applied" } | { kind: "refused"; reason: R } | null> {
  if (!isWellFormedToken(ownerToken)) return null;
  return editTripByOwnerTokenHash(hashToken(ownerToken), decide);
}
