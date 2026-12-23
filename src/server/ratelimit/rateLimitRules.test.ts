import { afterEach, describe, expect, it, vi } from "vitest";
import { placesSearchRule, planBRule } from "./rateLimitRules";

describe("rate limit rules", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("has the recommended defaults: Plan B 10 per 10 minutes, places 60 per minute", () => {
    vi.stubEnv("RATE_LIMIT_PLAN_B_MAX", undefined);
    vi.stubEnv("RATE_LIMIT_PLACES_MAX", undefined);
    expect(planBRule()).toEqual({
      scope: "plan_b",
      limit: 10,
      windowMs: 600_000,
    });
    expect(placesSearchRule()).toEqual({
      scope: "places_search",
      limit: 60,
      windowMs: 60_000,
    });
  });

  it("uses a valid override from the environment", () => {
    vi.stubEnv("RATE_LIMIT_PLAN_B_MAX", "25");
    vi.stubEnv("RATE_LIMIT_PLACES_MAX", " 120 ");
    expect(planBRule().limit).toBe(25);
    expect(placesSearchRule().limit).toBe(120);
  });

  it.each(["0", "-3", "abc", "10.5", "", "1e3", "0x10", "9999999999"])(
    "ignores the override %j and keeps the default",
    (value) => {
      vi.stubEnv("RATE_LIMIT_PLAN_B_MAX", value);
      vi.stubEnv("RATE_LIMIT_PLACES_MAX", value);
      expect(planBRule().limit).toBe(10);
      expect(placesSearchRule().limit).toBe(60);
    },
  );
});
