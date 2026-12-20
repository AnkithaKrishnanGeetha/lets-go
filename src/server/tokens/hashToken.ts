import "server-only";
import { createHash } from "node:crypto";

/**
 * One-way fingerprint of a token (SHA-256, 64 lowercase hex characters).
 * Only this hash is stored in the database. When a link is opened, the token from
 * the URL is hashed the same way and looked up. The same token always gives the same hash.
 */
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
