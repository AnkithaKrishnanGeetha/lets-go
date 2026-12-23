import "server-only";
import { createHash } from "node:crypto";
import { countRequest, deleteOldCounters } from "@/server/db/rateLimitQueries";
import { log } from "@/server/logging/log";
import { traced } from "@/server/logging/traced";
import type { RateLimitRule } from "./rateLimitRules";

export type RateLimitResult =
  { allowed: true } | { allowed: false; retryAfterSeconds: number };

const CLEANUP_AFTER_MS = 60 * 60_000; // rows of windows that ended over an hour ago
const CLEANUP_ONE_IN = 20;

/** The stored key: a hash of scope and value, so it cannot be linked to a trip's token hash. */
function keyHash(scope: string, keyValue: string): string {
  return createHash("sha256").update(`${scope}:${keyValue}`).digest("hex");
}

/**
 * Counts one request against a fixed time window and says whether it is allowed (follow-up F5).
 * `keyValue` is the owner token (Plan B) or the hashed caller (places search); it is hashed again
 * here and never stored or logged as given. Refused requests are not counted. `clock` is read before the database call and again after a refusal.
 * Errors are not caught: the caller answers 500 (fail closed).
 */
export const checkRateLimit = traced(
  "ratelimit/rateLimit.ts",
  "checkRateLimit",
  async (
    rule: RateLimitRule,
    keyValue: string,
    clock: () => Date = () => new Date(),
    random: () => number = Math.random,
  ): Promise<RateLimitResult> => {
    const windowOf = (time: Date) =>
      Math.floor(time.getTime() / rule.windowMs) * rule.windowMs;
    const hash = keyHash(rule.scope, keyValue);

    let at = clock();
    let start = windowOf(at);
    let allowed = await countRequest(hash, new Date(start), rule.limit);
    if (!allowed) {
      // The database call may have been slow. Read the clock again: if the window has ended in the
      // meantime, this request belongs to the new window and gets a fresh chance; otherwise the
      // Retry-After is worked out from the time NOW, so it never overstates the wait.
      const later = clock();
      if (windowOf(later) !== start) {
        start = windowOf(later);
        allowed = await countRequest(hash, new Date(start), rule.limit);
      }
      at = later;
    }

    // Best effort: a failed cleanup must never block a request.
    if (random() < 1 / CLEANUP_ONE_IN) {
      await deleteOldCounters(new Date(at.getTime() - CLEANUP_AFTER_MS)).catch(
        () => log("warn", "rate_limit_cleanup_failed"),
      );
    }

    if (allowed) return { allowed: true };
    log("warn", "rate_limited", { operation: rule.scope });
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((start + rule.windowMs - at.getTime()) / 1000),
    );
    return { allowed: false, retryAfterSeconds };
  },
);
