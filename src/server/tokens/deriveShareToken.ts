import "server-only";
import { createHmac } from "node:crypto";

const MIN_SECRET_LENGTH = 32;

/**
 * Makes the share token for a trip from its owner token and a server secret
 * (HMAC-SHA256, base64url, 43 characters). The same owner token always gives the
 * same share token, so the owner can see the share link again at any time, while the
 * database still stores only the hash of it (REQ-4.1, REQ-4.2).
 * Without SHARE_TOKEN_SECRET the share token cannot be guessed from the owner token.
 *
 * A missing or invalid secret THROWS (saving and opening trips fail). A different valid
 * secret does not throw: it gives other share tokens, so the stored hash no longer matches
 * (getTripByOwnerToken then returns shareToken null). Links already sent keep working,
 * because they are looked up by the stored hash. Changing the secret does not revoke them.
 */
export function deriveShareToken(ownerToken: string): string {
  const secret = process.env.SHARE_TOKEN_SECRET;
  if (!secret) throw new Error("SHARE_TOKEN_SECRET is not set");
  // A stray space or newline (easy to paste into a dashboard) would silently change every share token.
  if (secret !== secret.trim()) {
    throw new Error(
      "SHARE_TOKEN_SECRET must not start or end with spaces or a newline",
    );
  }
  if (secret.length < MIN_SECRET_LENGTH) {
    throw new Error(
      `SHARE_TOKEN_SECRET must be at least ${MIN_SECRET_LENGTH} characters`,
    );
  }
  return createHmac("sha256", secret).update(ownerToken).digest("base64url");
}
