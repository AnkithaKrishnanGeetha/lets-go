import "server-only";
import { createHmac } from "node:crypto";

const MIN_SECRET_LENGTH = 32;
const UNKNOWN_CALLER = "unknown";

/**
 * Who is calling, as a value that is safe to store: HMAC-SHA256 of the caller's IP with a server
 * secret (RATE_LIMIT_SECRET), so the raw IP is never stored and the hash cannot be reversed by
 * trying all IPv4 addresses without the secret. The IP is the first entry of `x-forwarded-for`
 * (Vercel sets it). Without the header every caller shares the one "unknown" bucket.
 * This relies on Vercel, which OVERWRITES `x-forwarded-for` with the real client IP. A proxy that
 * only appends to the header would let a caller pick their own bucket, so do not move the app
 * behind such a proxy without changing this.
 * A missing or invalid secret THROWS (the route then answers 500: fail closed).
 */
export function callerKey(headers: Headers): string {
  const secret = process.env.RATE_LIMIT_SECRET;
  if (!secret) throw new Error("RATE_LIMIT_SECRET is not set");
  if (secret !== secret.trim()) {
    throw new Error(
      "RATE_LIMIT_SECRET must not start or end with spaces or a newline",
    );
  }
  if (secret.length < MIN_SECRET_LENGTH) {
    throw new Error(
      `RATE_LIMIT_SECRET must be at least ${MIN_SECRET_LENGTH} characters`,
    );
  }
  const ip =
    headers.get("x-forwarded-for")?.split(",")[0].trim() || UNKNOWN_CALLER;
  return createHmac("sha256", secret).update(ip).digest("hex");
}
