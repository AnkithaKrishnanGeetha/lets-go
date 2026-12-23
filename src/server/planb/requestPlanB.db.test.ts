import { createHash, randomUUID } from "node:crypto";
import { and, eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { getDb } from "@/server/db/client";
import { isLocalDatabase } from "@/server/db/localDatabase";
import {
  events,
  options,
  planBRequests,
  rateLimits,
  trips,
} from "@/server/db/schema";
import { hashToken } from "@/server/tokens/hashToken";
import { createTrip } from "@/server/trips/createTrip";
import { sampleTrip } from "@/server/trips/sampleTrip";
import type { Candidate } from "@/shared/candidate";
import { planBResponseSchema, type PlanBRequest } from "@/shared/planBApi";
import { requestPlanB } from "./requestPlanB";
import type { PlanBProviders } from "./types";

// Database test: runs against the LOCAL Supabase database only (see localDatabase.ts).
describe.skipIf(!isLocalDatabase(process.env.DATABASE_URL ?? ""))(
  "requestPlanB (local Supabase)",
  () => {
    const marker = `plan-b-test-${randomUUID()}`;
    let ownerToken = "";

    const place = (
      placeId: string,
      category: string,
      name = `Place ${placeId}`,
    ): Candidate => ({
      placeId,
      name,
      category,
      location: { lat: 49.4, lng: 8.69 },
      openingHoursToday: { opensAt: "08:00", closesAt: "22:00" },
    });
    // Six places: a refresh can still find new ones after the first three are shown.
    const places = [
      place("place-castle", "museum", "Heidelberg Castle"),
      place("m2", "museum"),
      place("c1", "cafe"),
      place("k1", "cinema"),
      place("c2", "cafe"),
      place("k2", "cinema"),
    ];
    const providers: PlanBProviders = {
      findCandidates: async () => places,
      getTravelMinutes: async (_origin, candidates) =>
        new Map(candidates.map((c, i) => [c.placeId, 5 + i])),
      getWeatherNow: async () => ({
        temperatureC: 12,
        precipitationProbability: 90,
      }),
    };

    const request: PlanBRequest = {
      disruption: { type: "rain" },
      location: { lat: 49.4, lng: 8.69 },
      now: { day: "2030-06-14", time: "09:00" },
    };

    beforeAll(async () => {
      vi.stubEnv("SHARE_TOKEN_SECRET", "test-secret-" + "x".repeat(32));
      // The existing tests send many requests for one trip; the limit has its own tests below.
      vi.stubEnv("RATE_LIMIT_PLAN_B_MAX", "1000");
      const created = await createTrip({
        ...sampleTrip,
        destination: { ...sampleTrip.destination, name: marker },
      });
      ownerToken = created.ownerToken;
    });

    afterAll(async () => {
      const mine = await getDb()
        .select({ anonymousTripId: trips.anonymousTripId })
        .from(trips)
        .where(eq(trips.destinationName, marker));
      if (mine.length > 0) {
        await getDb()
          .delete(events)
          .where(
            inArray(
              events.anonymousTripId,
              mine.map((row) => row.anonymousTripId),
            ),
          );
      }
      await getDb().delete(trips).where(eq(trips.destinationName, marker));
      vi.unstubAllEnvs();
    });

    async function ok(overrides: Partial<PlanBRequest> = {}) {
      const result = await requestPlanB(
        ownerToken,
        { ...request, ...overrides },
        providers,
      );
      if (result.kind !== "ok")
        throw new Error(`expected ok, got ${result.kind}`);
      return result.response;
    }

    it("returns 2-3 options that fit the response schema and saves the request and its options", async () => {
      const response = await ok();
      expect(planBResponseSchema.safeParse(response).success).toBe(true);
      expect(response.options.length).toBeGreaterThanOrEqual(2);
      expect(response.refreshCount).toBe(0);

      const [saved] = await getDb()
        .select()
        .from(planBRequests)
        .where(eq(planBRequests.id, response.requestId));
      expect(saved.disruptionType).toBe("rain");
      expect(saved.refreshCount).toBe(0);
      // The castle at 10:00 is the next upcoming activity today.
      expect(saved.affectedActivity?.name).toBe("Castle");

      const stored = await getDb()
        .select()
        .from(options)
        .where(eq(options.requestId, response.requestId));
      expect(stored.map((o) => o.id).sort()).toEqual(
        response.options.map((o) => o.id).sort(),
      );
    });

    it("does not store the caller's location or free text anywhere in the request row", async () => {
      const response = await ok({
        disruption: { type: "free_text", text: "Grandma wants Zwiebelkuchen" },
        location: { lat: 49.40771, lng: 8.69081 },
      });
      const [saved] = await getDb()
        .select()
        .from(planBRequests)
        .where(eq(planBRequests.id, response.requestId));
      const stored = JSON.stringify(saved);
      for (const secret of ["Zwiebelkuchen", "49.40771", "8.69081"]) {
        expect(stored).not.toContain(secret);
      }
      expect(saved.disruptionType).toBe("free_text");
    });

    it("stores no affected activity when the day has nothing upcoming", async () => {
      const response = await ok({ now: { day: "2030-06-16", time: "09:00" } });
      const [saved] = await getDb()
        .select()
        .from(planBRequests)
        .where(eq(planBRequests.id, response.requestId));
      expect(saved.affectedActivity).toBeNull();
    });

    it("writes one anonymous event with no trip content", async () => {
      const response = await ok();
      const [trip] = await getDb()
        .select({ anonymousTripId: trips.anonymousTripId })
        .from(trips)
        .where(eq(trips.destinationName, marker));
      const rows = await getDb()
        .select()
        .from(events)
        .where(eq(events.requestId, response.requestId));
      expect(rows).toHaveLength(1);
      expect(rows[0].type).toBe("plan_b_requested");
      expect(rows[0].anonymousTripId).toBe(trip.anonymousTripId);
      expect(rows[0].optionId).toBeNull();
      // Only these columns exist: ids, a type and a time. Nothing can carry a name or a place.
      expect(Object.keys(rows[0]).sort()).toEqual(
        [
          "anonymousTripId",
          "createdAt",
          "id",
          "optionId",
          "optionIds",
          "requestId",
          "type",
        ].sort(),
      );
      // C-G10: the option IDs that were shown, in the order of the cards (they cannot be read from
      // the options table once the trip is deleted).
      expect(rows[0].optionIds).toEqual(response.options.map((o) => o.id));
    });

    it("shows 'Already planned' for an option at the same place as a trip activity, and keeps the option", async () => {
      const response = await ok();
      const castle = response.options.find((o) => o.placeId === "place-castle");
      expect(castle?.alreadyPlanned).toEqual({
        day: "2030-06-14",
        time: "10:00",
      });
      for (const other of response.options.filter(
        (o) => o.placeId !== "place-castle",
      )) {
        expect(other.alreadyPlanned).toBeUndefined();
      }
    });

    it("uses the named affected activity when the trip has it, and refuses one it does not", async () => {
      const named = await ok({
        affectedActivity: { day: "2030-06-14", time: "10:00", name: "Castle" },
      });
      expect(named.options.length).toBeGreaterThan(0);

      const result = await requestPlanB(
        ownerToken,
        {
          ...request,
          affectedActivity: { day: "2030-06-14", time: "10:00", name: "Zoo" },
        },
        providers,
      );
      expect(result).toMatchObject({
        kind: "invalid",
        path: "affectedActivity",
      });
    });

    it("refuses a day that is not a trip day, before any request is saved", async () => {
      // Only this trip's rows are counted: other database tests run in parallel.
      const [mine] = await getDb()
        .select({ id: trips.id })
        .from(trips)
        .where(eq(trips.ownerTokenHash, hashToken(ownerToken)));
      const countMine = async () =>
        (
          await getDb()
            .select()
            .from(planBRequests)
            .where(eq(planBRequests.tripId, mine.id))
        ).length;
      const before = await countMine();
      for (const day of ["2030-06-13", "2030-06-17"]) {
        const result = await requestPlanB(
          ownerToken,
          { ...request, now: { day, time: "09:00" } },
          providers,
        );
        expect(result).toEqual({ kind: "outside_trip_dates" });
      }
      expect(await countMine()).toBe(before);
    });

    it("answers not_found for an unknown or malformed token", async () => {
      expect(await requestPlanB("x".repeat(43), request, providers)).toEqual({
        kind: "not_found",
      });
      expect(await requestPlanB("short", request, providers)).toEqual({
        kind: "not_found",
      });
    });

    it("refreshes without repeating shown places, counts refreshes, and refuses the 4th", async () => {
      const first = await ok();
      const shown = new Set(first.options.map((o) => o.placeId));

      const second = await ok({ refreshOfRequestId: first.requestId });
      expect(second.refreshCount).toBe(1);
      expect(second.options.length).toBeGreaterThan(0);
      for (const option of second.options)
        expect(shown).not.toContain(option.placeId);
      second.options.forEach((o) => shown.add(o.placeId));

      const [event] = await getDb()
        .select()
        .from(events)
        .where(eq(events.requestId, second.requestId));
      expect(event.type).toBe("plan_b_refreshed");

      // The third request excludes places from BOTH earlier requests.
      const third = await ok({ refreshOfRequestId: second.requestId });
      expect(third.refreshCount).toBe(2);
      for (const option of third.options)
        expect(shown).not.toContain(option.placeId);

      const fourth = await ok({ refreshOfRequestId: third.requestId });
      expect(fourth.refreshCount).toBe(3);

      expect(
        await requestPlanB(
          ownerToken,
          { ...request, refreshOfRequestId: fourth.requestId },
          providers,
        ),
      ).toEqual({ kind: "refresh_limit_reached" });
    });

    it("an old request ID cannot skip the limit or repeat places: the same reason gets the SAVED refresh back (REQ-2.5)", async () => {
      const first = await ok();
      const second = await ok({ refreshOfRequestId: first.requestId });
      expect(second.refreshCount).toBe(1);

      const tripRequests = async () =>
        (
          await getDb()
            .select({ id: planBRequests.id })
            .from(planBRequests)
            .where(eq(planBRequests.refreshOfRequestId, first.requestId))
        ).length;
      const refreshEvents = async () =>
        (
          await getDb()
            .select()
            .from(events)
            .where(eq(events.type, "plan_b_refreshed"))
        ).filter((e) => e.requestId === second.requestId).length;

      // Reusing the ORIGINAL request ID with the same reason again and again: always the same saved
      // answer, in the same order, nothing new saved, no refresh spent.
      for (let attempt = 0; attempt < 5; attempt++) {
        const replay = await ok({ refreshOfRequestId: first.requestId });
        expect(replay.requestId).toBe(second.requestId);
        expect(replay.refreshCount).toBe(1);
        expect(replay.options.map((o) => o.id)).toEqual(
          second.options.map((o) => o.id),
        );
      }
      expect(await tripRequests()).toBe(1);
      expect(await refreshEvents()).toBe(1);

      // A different reason on options that were already refreshed is refused.
      expect(
        await requestPlanB(
          ownerToken,
          {
            ...request,
            disruption: { type: "tired" },
            refreshOfRequestId: first.requestId,
          },
          providers,
        ),
      ).toMatchObject({ kind: "invalid", path: "refreshOfRequestId" });
      expect(await tripRequests()).toBe(1);

      // The newest options can still be refreshed, and the chain still stops after 3 refreshes.
      const third = await ok({ refreshOfRequestId: second.requestId });
      const fourth = await ok({ refreshOfRequestId: third.requestId });
      expect(fourth.refreshCount).toBe(3);
      expect(
        await requestPlanB(
          ownerToken,
          { ...request, refreshOfRequestId: fourth.requestId },
          providers,
        ),
      ).toEqual({ kind: "refresh_limit_reached" });
      // Replaying an old step still works at the limit (it spends nothing).
      expect(
        (await ok({ refreshOfRequestId: third.requestId })).requestId,
      ).toBe(fourth.requestId);
    });

    it("two refreshes of the same options at the same moment: one is saved, the other gets that same answer (database backstop)", async () => {
      const first = await ok();
      // Only this trip's events are counted: other test files write events at the same time.
      const [mine] = await getDb()
        .select({ anonymousTripId: trips.anonymousTripId })
        .from(trips)
        .where(eq(trips.ownerTokenHash, hashToken(ownerToken)));
      const countRefreshEvents = async () =>
        (
          await getDb()
            .select()
            .from(events)
            .where(
              and(
                eq(events.type, "plan_b_refreshed"),
                eq(events.anonymousTripId, mine.anonymousTripId),
              ),
            )
        ).length;
      const refreshEventsBefore = await countRefreshEvents();

      const refresh = () =>
        requestPlanB(
          ownerToken,
          { ...request, refreshOfRequestId: first.requestId },
          providers,
        );
      const results = await Promise.all([refresh(), refresh()]);

      const answers = results.map((r) => {
        if (r.kind !== "ok") throw new Error(`expected ok, got ${r.kind}`);
        return r.response;
      });
      // Both callers get the SAME saved answer.
      expect(answers[0].requestId).toBe(answers[1].requestId);
      expect(answers[0].options.map((o) => o.id)).toEqual(
        answers[1].options.map((o) => o.id),
      );

      expect(
        await getDb()
          .select()
          .from(planBRequests)
          .where(eq(planBRequests.refreshOfRequestId, first.requestId)),
      ).toHaveLength(1);
      // Exactly one refresh event was written, and it belongs to that request: the other call
      // wrote nothing.
      expect(await countRefreshEvents()).toBe(refreshEventsBefore + 1);
      const winnerEvents = await getDb()
        .select()
        .from(events)
        .where(eq(events.requestId, answers[0].requestId));
      expect(winnerEvents).toHaveLength(1);
      expect(winnerEvents[0].type).toBe("plan_b_refreshed");
    });

    it("answers not_found, saves nothing and writes no event when the trip is deleted while the providers run", async () => {
      const created = await createTrip({
        ...sampleTrip,
        destination: { ...sampleTrip.destination, name: `${marker}-gone` },
      });
      const [tripRow] = await getDb()
        .select({ anonymousTripId: trips.anonymousTripId })
        .from(trips)
        .where(eq(trips.ownerTokenHash, hashToken(created.ownerToken)));
      const deletingProviders: PlanBProviders = {
        ...providers,
        findCandidates: async (situation) => {
          // Someone deletes the trip while Google is being asked.
          await getDb()
            .delete(trips)
            .where(eq(trips.ownerTokenHash, hashToken(created.ownerToken)));
          return providers.findCandidates(situation);
        },
      };

      const result = await requestPlanB(
        created.ownerToken,
        request,
        deletingProviders,
      );

      expect(result).toEqual({ kind: "not_found" });
      expect(
        await getDb()
          .select()
          .from(events)
          .where(eq(events.anonymousTripId, tripRow.anonymousTripId)),
      ).toHaveLength(0);
    });

    it("a refresh that finds nothing new is a normal answer: no options, refreshCount up by one, the refresh still counted (REQ-2.5)", async () => {
      const fewPlaces: PlanBProviders = {
        ...providers,
        findCandidates: async () => places.slice(0, 3),
      };
      const first = await requestPlanB(ownerToken, request, fewPlaces);
      if (first.kind !== "ok") throw new Error("expected ok");
      expect(first.response.options).toHaveLength(3);

      const second = await requestPlanB(
        ownerToken,
        { ...request, refreshOfRequestId: first.response.requestId },
        fewPlaces,
      );
      if (second.kind !== "ok") throw new Error("expected ok");
      expect(planBResponseSchema.safeParse(second.response).success).toBe(true);
      expect(second.response.options).toEqual([]);
      expect(second.response.refreshCount).toBe(1);

      const [event] = await getDb()
        .select()
        .from(events)
        .where(eq(events.requestId, second.response.requestId));
      expect(event.type).toBe("plan_b_refreshed");
      expect(
        await getDb()
          .select()
          .from(options)
          .where(eq(options.requestId, second.response.requestId)),
      ).toHaveLength(0);
    });

    it("refuses a refresh of an unknown request or of another trip's request", async () => {
      const unknown = await requestPlanB(
        ownerToken,
        { ...request, refreshOfRequestId: randomUUID() },
        providers,
      );
      expect(unknown).toMatchObject({
        kind: "invalid",
        path: "refreshOfRequestId",
      });

      const other = await createTrip({
        ...sampleTrip,
        destination: { ...sampleTrip.destination, name: marker },
      });
      const otherResult = await requestPlanB(
        other.ownerToken,
        request,
        providers,
      );
      if (otherResult.kind !== "ok") throw new Error("expected ok");
      const foreign = await requestPlanB(
        ownerToken,
        { ...request, refreshOfRequestId: otherResult.response.requestId },
        providers,
      );
      expect(foreign).toMatchObject({
        kind: "invalid",
        path: "refreshOfRequestId",
      });
    });

    it("deleting a trip deletes its requests and options but keeps the events (O1)", async () => {
      const created = await createTrip({
        ...sampleTrip,
        destination: { ...sampleTrip.destination, name: `${marker}-delete` },
      });
      const result = await requestPlanB(created.ownerToken, request, providers);
      if (result.kind !== "ok") throw new Error("expected ok");
      const requestId = result.response.requestId;

      await getDb()
        .delete(trips)
        .where(eq(trips.ownerTokenHash, hashToken(created.ownerToken)));

      expect(
        await getDb()
          .select()
          .from(planBRequests)
          .where(eq(planBRequests.id, requestId)),
      ).toHaveLength(0);
      expect(
        await getDb()
          .select()
          .from(options)
          .where(eq(options.requestId, requestId)),
      ).toHaveLength(0);
      const kept = await getDb()
        .select()
        .from(events)
        .where(eq(events.requestId, requestId));
      expect(kept).toHaveLength(1);
      await getDb().delete(events).where(eq(events.requestId, requestId));
    });

    describe("rate limit (follow-up F5)", () => {
      // Only the counters of the given token, so other test files running in parallel cannot disturb the numbers.
      const rowsOf = async (token: string) => {
        const hash = createHash("sha256")
          .update(`plan_b:${token}`)
          .digest("hex");
        return (await getDb().select().from(rateLimits)).filter(
          (r) => r.keyHash === hash,
        );
      };

      it("refuses the request over the limit with a Retry-After, before any provider is called", async () => {
        const created = await createTrip({
          ...sampleTrip,
          destination: { ...sampleTrip.destination, name: marker },
        });
        vi.stubEnv("RATE_LIMIT_PLAN_B_MAX", "2");
        const findCandidates = vi.fn(providers.findCandidates);
        const counting = { ...providers, findCandidates };
        for (let i = 0; i < 2; i++) {
          const result = await requestPlanB(
            created.ownerToken,
            request,
            counting,
          );
          expect(result.kind).toBe("ok");
        }
        const refused = await requestPlanB(
          created.ownerToken,
          request,
          counting,
        );
        expect(refused.kind).toBe("rate_limited");
        if (refused.kind === "rate_limited") {
          expect(refused.retryAfterSeconds).toBeGreaterThanOrEqual(1);
          expect(refused.retryAfterSeconds).toBeLessThanOrEqual(600);
        }
        expect(findCandidates).toHaveBeenCalledTimes(2);
        vi.stubEnv("RATE_LIMIT_PLAN_B_MAX", "1000");
      });

      it("creates no counter row for an unknown or malformed token", async () => {
        expect(
          (await requestPlanB("B".repeat(43), request, providers)).kind,
        ).toBe("not_found");
        expect((await requestPlanB("short", request, providers)).kind).toBe(
          "not_found",
        );
        expect(await rowsOf("B".repeat(43))).toHaveLength(0);
        expect(await rowsOf("short")).toHaveLength(0);
      });

      it("does not count a wrong day, an unknown refresh or a replayed refresh", async () => {
        const created = await createTrip({
          ...sampleTrip,
          destination: { ...sampleTrip.destination, name: marker },
        });
        const run = (req: PlanBRequest) =>
          requestPlanB(created.ownerToken, req, providers);
        const total = async () =>
          (await rowsOf(created.ownerToken)).reduce(
            (sum, r) => sum + r.count,
            0,
          );

        const start = await total();
        expect(
          (await run({ ...request, now: { day: "2030-07-01", time: "09:00" } }))
            .kind,
        ).toBe("outside_trip_dates");
        expect(
          (await run({ ...request, refreshOfRequestId: randomUUID() })).kind,
        ).toBe("invalid");
        expect(await total()).toBe(start);

        const first = await run(request);
        if (first.kind !== "ok") throw new Error("expected ok");
        const refresh = {
          ...request,
          refreshOfRequestId: first.response.requestId,
        };
        await run(refresh);
        const afterRefresh = await total();
        expect(afterRefresh).toBe(start + 2);
        await run(refresh); // replay of the saved refresh
        expect(await total()).toBe(afterRefresh);
      });
    });

    it("gives every trip its own anonymous trip ID that is not its token hash", async () => {
      const rows = await getDb()
        .select({
          anonymousTripId: trips.anonymousTripId,
          ownerTokenHash: trips.ownerTokenHash,
          shareTokenHash: trips.shareTokenHash,
        })
        .from(trips)
        .where(eq(trips.destinationName, marker));
      expect(rows.length).toBeGreaterThanOrEqual(2);
      expect(new Set(rows.map((r) => r.anonymousTripId)).size).toBe(
        rows.length,
      );
      for (const row of rows) {
        expect(row.anonymousTripId).not.toBe(row.ownerTokenHash);
        expect(row.anonymousTripId).not.toBe(row.shareTokenHash);
      }
    });
  },
);
