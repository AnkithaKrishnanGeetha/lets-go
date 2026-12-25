import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";

/** The server keeps only the SHA-256 hash of the owner key (hex), never the key (CLAUDE.md §5.4). */
const SHA256_HEX = /^[0-9a-f]{64}$/;

/**
 * Shortest key accepted. `openssl rand -base64 32` gives 44 characters (256 bits); 32 characters of
 * base64 are still well over 128 bits. A shorter key is refused even if its hash matches, so a weak
 * key cannot be used by mistake.
 */
export const MIN_ADMIN_KEY_LENGTH = 32;

/**
 * Is this the owner key of the system dashboard (REQ-5.2)? False when ADMIN_KEY_HASH is not set
 * or not a SHA-256 hex value (the dashboard is then off). The hashes are compared in constant time.
 * The key is never logged or returned.
 */
export function isAdminKey(candidate: string): boolean {
  const expected = (process.env.ADMIN_KEY_HASH ?? "").trim().toLowerCase();
  if (!SHA256_HEX.test(expected)) return false;
  if (candidate.length < MIN_ADMIN_KEY_LENGTH) return false;
  const actual = createHash("sha256").update(candidate, "utf8").digest();
  return timingSafeEqual(actual, Buffer.from(expected, "hex"));
}
