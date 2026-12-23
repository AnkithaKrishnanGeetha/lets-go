import "server-only";

export type RateLimitRule = {
  /** Part of the key, so two limits never share a counter. */
  scope: "plan_b" | "places_search";
  limit: number;
  windowMs: number;
};

const MINUTE_MS = 60_000;

/** Recommended limits (decided for task 11b). The environment can override the numbers. */
const DEFAULT_PLAN_B_LIMIT = 10; // per trip, per 10 minutes
const DEFAULT_PLACES_LIMIT = 60; // per caller, per minute

/** A positive whole number from the environment, otherwise the default (a typo must not switch the limit off). */
function limitFromEnv(name: string, fallback: number): number {
  const text = process.env[name]?.trim() ?? "";
  if (!/^[1-9][0-9]{0,8}$/.test(text)) return fallback;
  return Number(text);
}

export function planBRule(): RateLimitRule {
  return {
    scope: "plan_b",
    limit: limitFromEnv("RATE_LIMIT_PLAN_B_MAX", DEFAULT_PLAN_B_LIMIT),
    windowMs: 10 * MINUTE_MS,
  };
}

export function placesSearchRule(): RateLimitRule {
  return {
    scope: "places_search",
    limit: limitFromEnv("RATE_LIMIT_PLACES_MAX", DEFAULT_PLACES_LIMIT),
    windowMs: MINUTE_MS,
  };
}
