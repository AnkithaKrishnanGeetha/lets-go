import { createHash, randomUUID } from "node:crypto";
import { and, gte, lt } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "@/server/db/client";
import { isLocalDatabase } from "@/server/db/localDatabase";
import { rateLimits } from "@/server/db/schema";
import { checkRateLimit } from "./rateLimit";
import type { RateLimitRule } from "./rateLimitRules";

const logged = vi.hoisted(() => ({ calls: [] as unknown[][] }));
vi.mock("@/server/logging/log", () => ({
  log: (...args: unknown[]) => logged.calls.push(args),
}));

// Database test: LOCAL Supabase only. Every test uses fresh random keys and a far-away
// time, so it never touches (or is touched by) real counters.
describe.skipIf(!isLocalDatabase(process.env.DATABASE_URL ?? ""))(
  "checkRateLimit (local Supabase)",
  () => {
    const rule = (limit: number, scope = "plan_b"): RateLimitRule => ({
      scope: scope as RateLimitRule["scope"],
      limit,
      windowMs: 60_000,
    });
    const T0 = new Date("2031-05-05T10:00:10.000Z"); // 10 s into a window
    const never = () => 1; // no cleanup
    const at = (time: Date) => () => time; // a clock that stands still

    let key = "";
    beforeEach(() => {
      key = `key-${randomUUID()}`;
      logged.calls.length = 0;
    });
    // Only this file's own years (2001 and 2031): never a row of another test or a real counter.
    afterAll(async () => {
      const db = getDb();
      await db
        .delete(rateLimits)
        .where(
          and(
            gte(rateLimits.windowStart, new Date("2031-01-01")),
            lt(rateLimits.windowStart, new Date("2032-01-01")),
          ),
        );
      await db
        .delete(rateLimits)
        .where(
          and(
            gte(rateLimits.windowStart, new Date("2001-01-01")),
            lt(rateLimits.windowStart, new Date("2002-01-01")),
          ),
        );
    });

    async function countRows() {
      return (await getDb().select().from(rateLimits)).filter(
        (r) => r.windowStart.getFullYear() === 2031,
      );
    }
    const hashOf = (value: string) =>
      createHash("sha256").update(`plan_b:${value}`).digest("hex");

    it("allows the first N calls and refuses call N+1 with a Retry-After inside the window", async () => {
      for (let i = 0; i < 3; i++) {
        expect(await checkRateLimit(rule(3), key, at(T0), never)).toEqual({
          allowed: true,
        });
      }
      const refused = await checkRateLimit(rule(3), key, at(T0), never);
      expect(refused).toEqual({ allowed: false, retryAfterSeconds: 50 });
    });

    it("does not count a refused call", async () => {
      await checkRateLimit(rule(1), key, at(T0), never);
      await checkRateLimit(rule(1), key, at(T0), never);
      await checkRateLimit(rule(1), key, at(T0), never);
      const rows = (await countRows()).filter((r) => r.keyHash === hashOf(key));
      expect(rows.map((r) => r.count)).toEqual([1]);
    });

    it("allows calls again in the next window", async () => {
      await checkRateLimit(rule(1), key, at(T0), never);
      expect((await checkRateLimit(rule(1), key, at(T0), never)).allowed).toBe(
        false,
      );
      const later = new Date(T0.getTime() + 60_000);
      expect(
        (await checkRateLimit(rule(1), key, at(later), never)).allowed,
      ).toBe(true);
    });

    it("rounds Retry-After up and never gives less than 1 second", async () => {
      await checkRateLimit(rule(1), key, at(T0), never);
      const lastMoment = new Date("2031-05-05T10:00:59.999Z");
      expect(await checkRateLimit(rule(1), key, at(lastMoment), never)).toEqual(
        {
          allowed: false,
          retryAfterSeconds: 1,
        },
      );
    });

    it("works out Retry-After from the time after the slow database call, not before it", async () => {
      await checkRateLimit(rule(1), key, at(T0), never);
      // Clock: 10 s into the window when the request arrives, 40 s in when the database answered.
      const times = [T0, new Date(T0.getTime() + 30_000)];
      const refused = await checkRateLimit(
        rule(1),
        key,
        () => times.shift() ?? T0,
        never,
      );
      expect(refused).toEqual({ allowed: false, retryAfterSeconds: 20 });
    });

    it("gives a fresh chance in the new window when the old one ended during the database call", async () => {
      await checkRateLimit(rule(1), key, at(T0), never);
      // Arrives in the full window, but the window has ended when the refusal comes back.
      const times = [T0, new Date(T0.getTime() + 55_000)];
      const result = await checkRateLimit(
        rule(1),
        key,
        () => times.shift() ?? T0,
        never,
      );
      expect(result).toEqual({ allowed: true });
    });

    it("counts different keys and different scopes separately", async () => {
      await checkRateLimit(rule(1), key, at(T0), never);
      expect(
        (await checkRateLimit(rule(1), `${key}-other`, at(T0), never)).allowed,
      ).toBe(true);
      expect(
        (await checkRateLimit(rule(1, "places_search"), key, at(T0), never))
          .allowed,
      ).toBe(true);
      expect((await checkRateLimit(rule(1), key, at(T0), never)).allowed).toBe(
        false,
      );
    });

    it("lets exactly N of 25 parallel calls through (atomic)", async () => {
      const results = await Promise.all(
        Array.from({ length: 25 }, () =>
          checkRateLimit(rule(10), key, at(T0), never),
        ),
      );
      expect(results.filter((r) => r.allowed)).toHaveLength(10);
    });

    it("deletes counters of windows that ended over an hour ago, and keeps current ones", async () => {
      // Year 2001, so the cleanup cutoff can never match a real row or another test file's rows.
      const now = new Date("2001-03-03T10:00:10.000Z");
      const old = new Date(now.getTime() - 2 * 3_600_000);
      await checkRateLimit(rule(5), `${key}-old`, at(old), never);
      await checkRateLimit(rule(5), `${key}-now`, at(now), () => 0); // cleanup runs
      const rows = (await getDb().select().from(rateLimits)).filter(
        (r) => r.windowStart.getFullYear() === 2001,
      );
      const starts = rows.map((r) => r.windowStart.getTime());
      expect(starts).not.toContain(Math.floor(old.getTime() / 60_000) * 60_000);
      expect(starts).toContain(Math.floor(now.getTime() / 60_000) * 60_000);
    });

    it("logs a refusal with the scope only: never the key, the value or an IP", async () => {
      await checkRateLimit(rule(1), key, at(T0), never);
      await checkRateLimit(rule(1), key, at(T0), never);
      const text = JSON.stringify(logged.calls);
      expect(text).toContain("rate_limited");
      expect(text).toContain("plan_b");
      expect(text).not.toContain(key);
    });
  },
);
