import { randomUUID } from "node:crypto";
import { eq, inArray, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { getDb } from "@/server/db/client";
import { isLocalDatabase } from "@/server/db/localDatabase";
import { activities, events, planBRequests, trips } from "@/server/db/schema";
import { hashToken } from "@/server/tokens/hashToken";
import { createTrip } from "@/server/trips/createTrip";
import { getTripByOwnerToken } from "@/server/trips/getTripByOwnerToken";
import { sampleTrip } from "@/server/trips/sampleTrip";
import { updateTrip } from "@/server/trips/updateTrip";
import type { Activity } from "@/shared/activity";
import type { Candidate } from "@/shared/candidate";
import type { PlanBRequest } from "@/shared/planBApi";
import { getTripResponseSchema } from "@/shared/tripApi";
import { acceptPlanB } from "./acceptPlanB";
import { requestPlanB } from "./requestPlanB";
import type { PlanBProviders } from "./types";

// Database test (local Supabase only): Edit trip (C4) and Plan B on the same day. An edit
// updates activities by ID, so a Plan B made before the edit still replaces the right activity.
// sampleTrip: 14–16 June 2030, Castle 10:00 on the 14th; the Plan B runs at 09:00 on the 14th,
// so it is "instead of" the Castle.
describe.skipIf(!isLocalDatabase(process.env.DATABASE_URL ?? ""))(
  "Plan B after an edit (local Supabase)",
  () => {
    const marker = `accept-after-edit-${randomUUID()}`;
    const today = "2030-06-14";
    const now = { day: today, time: "09:05" };
    const place = (placeId: string, category: string): Candidate => ({
      placeId,
      name: `Test ${placeId}`,
      category,
      location: { lat: 49.4, lng: 8.69 },
      openingHoursToday: { opensAt: "08:00", closesAt: "22:00" },
    });
    const places = [
      place("p-museum", "museum"),
      place("p-cafe", "cafe"),
      place("p-cinema", "cinema"),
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
      now: { day: today, time: "09:00" },
    };

    beforeAll(() => {
      vi.stubEnv("SHARE_TOKEN_SECRET", "test-secret-" + "x".repeat(32));
      vi.stubEnv("RATE_LIMIT_PLAN_B_MAX", "1000");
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

    async function newTrip(extra: Activity[] = []) {
      const { ownerToken } = await createTrip({
        ...sampleTrip,
        destination: { ...sampleTrip.destination, name: marker },
        activities: [...sampleTrip.activities, ...extra],
      });
      const [row] = await getDb()
        .select()
        .from(trips)
        .where(eq(trips.ownerTokenHash, hashToken(ownerToken)));
      return { ownerToken, tripId: row.id };
    }
    async function plan(ownerToken: string) {
      const result = await requestPlanB(ownerToken, request, providers);
      if (result.kind !== "ok") throw new Error(`plan: ${result.kind}`);
      return result.response;
    }
    /** The owner opens Edit trip, adds dinner on the 16th, and saves; today is untouched. */
    async function addDinner(ownerToken: string) {
      const current = await getTripByOwnerToken(ownerToken);
      if (!current) throw new Error("trip gone");
      const result = await updateTrip(
        ownerToken,
        {
          ...current.trip,
          activities: [
            ...current.trip.activities,
            {
              day: "2030-06-16",
              time: "19:00",
              name: "Dinner",
              type: "unknown",
              isPlanB: false,
            },
          ],
        },
        today,
      );
      expect(result.kind).toBe("saved");
    }
    const waitingOnLocks = async () =>
      Number(
        (
          await getDb().execute<{ n: string }>(
            sql`select count(*) as n from pg_stat_activity where wait_event_type = 'Lock' and datname = current_database()`,
          )
        )[0].n,
      );
    const waitUntilWaiting = async (count: number) => {
      for (let i = 0; i < 200 && (await waitingOnLocks()) < count; i += 1) {
        await new Promise((resolve) => setTimeout(resolve, 10));
      }
      expect(await waitingOnLocks()).toBeGreaterThanOrEqual(count);
    };
    const todaysRows = async (tripId: string) =>
      (
        await getDb()
          .select()
          .from(activities)
          .where(eq(activities.tripId, tripId))
      ).filter((row) => row.day === today);

    it("C1 + C2: accept, edit another day, choose again: the choice still replaces the same activity, no duplicate", async () => {
      const { ownerToken, tripId } = await newTrip();
      const [castle] = await todaysRows(tripId);
      const response = await plan(ownerToken);
      const [first, second] = response.options;

      expect(
        (
          await acceptPlanB(ownerToken, response.requestId, {
            optionId: first.id,
            now,
          })
        ).kind,
      ).toBe("ok");
      await addDinner(ownerToken);

      // C1: the edit left today's accepted row (and the Plan B request's link to it) unchanged.
      const [afterEdit] = await todaysRows(tripId);
      expect(afterEdit).toMatchObject({
        id: castle.id,
        name: first.name,
        isPlanB: true,
      });
      const [session] = await getDb()
        .select()
        .from(planBRequests)
        .where(eq(planBRequests.id, response.requestId));
      expect(session.acceptedActivityId).toBe(castle.id);

      // C2: choosing another option of the same Plan B replaces that row, it adds nothing.
      expect(
        (
          await acceptPlanB(ownerToken, response.requestId, {
            optionId: second.id,
            now,
          })
        ).kind,
      ).toBe("ok");
      const rows = await todaysRows(tripId);
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({
        id: castle.id,
        name: second.name,
        isPlanB: true,
      });
    });

    it("C1: options shown, then an edit, then accept: the option still replaces the Castle", async () => {
      const { ownerToken, tripId } = await newTrip();
      const [castle] = await todaysRows(tripId);
      const response = await plan(ownerToken);

      await addDinner(ownerToken);
      expect(
        (
          await acceptPlanB(ownerToken, response.requestId, {
            optionId: response.options[0].id,
            now,
          })
        ).kind,
      ).toBe("ok");

      const rows = await todaysRows(tripId);
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({
        id: castle.id,
        name: response.options[0].name,
      });
    });

    it("C3: deleting the activity a Plan B points to empties the link; accepting then adds the place, without an error", async () => {
      const { ownerToken, tripId } = await newTrip();
      const response = await plan(ownerToken);
      const current = await getTripByOwnerToken(ownerToken);
      if (!current) throw new Error("trip gone");

      const edit = await updateTrip(
        ownerToken,
        {
          ...current.trip,
          activities: current.trip.activities.filter(
            (a) => a.name !== "Castle",
          ),
        },
        today,
      );
      expect(edit.kind).toBe("saved");
      const [session] = await getDb()
        .select()
        .from(planBRequests)
        .where(eq(planBRequests.id, response.requestId));
      expect(session.affectedActivityId).toBeNull();

      expect(
        (
          await acceptPlanB(ownerToken, response.requestId, {
            optionId: response.options[0].id,
            now,
          })
        ).kind,
      ).toBe("ok");
      const rows = await todaysRows(tripId);
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({
        name: response.options[0].name,
        isPlanB: true,
      });
    });
    it("an edit that deletes the target while Plan B is searching gives a clear retry answer, not a crash", async () => {
      const { ownerToken, tripId } = await newTrip();
      // A provider that is slow on purpose: while it "searches", the owner deletes the Castle.
      const slow: PlanBProviders = {
        ...providers,
        findCandidates: async (...args) => {
          const current = await getTripByOwnerToken(ownerToken);
          if (!current) throw new Error("trip gone");
          const edit = await updateTrip(
            ownerToken,
            {
              ...current.trip,
              activities: current.trip.activities.filter(
                (a) => a.name !== "Castle",
              ),
            },
            today,
          );
          expect(edit.kind).toBe("saved");
          return providers.findCandidates(...args);
        },
      };

      const result = await requestPlanB(ownerToken, request, slow);

      expect(result).toEqual({
        kind: "invalid",
        path: "affectedActivity",
        message: "Your plan changed while we were looking. Please try again.",
      });
      const saved = await getDb()
        .select()
        .from(planBRequests)
        .where(eq(planBRequests.tripId, tripId));
      expect(saved).toHaveLength(0); // nothing half-saved
    });

    it("an edit and an accept on the same activity never deadlock (same lock order)", async () => {
      const { ownerToken, tripId } = await newTrip();
      const [castle] = await todaysRows(tripId);
      const response = await plan(ownerToken);
      const current = await getTripByOwnerToken(ownerToken);
      if (!current) throw new Error("trip gone");

      // A blocker holds the Castle row, so both operations queue behind it in a known order:
      // first the edit (which deletes the Castle), then the accept (which replaces it). When the
      // blocker lets go, the edit gets the row first. With opposite lock orders the two would now
      // wait for each other and Postgres would abort one of them (deadlock, a 500).
      let release = () => {};
      const released = new Promise<void>((resolve) => (release = resolve));
      let held = () => {};
      const isHeld = new Promise<void>((resolve) => (held = resolve));
      const blocker = getDb().transaction(async (tx) => {
        await tx
          .select()
          .from(activities)
          .where(eq(activities.id, castle.id))
          .for("update");
        held();
        await released;
      });
      await isHeld;

      const edit = updateTrip(
        ownerToken,
        {
          ...current.trip,
          activities: current.trip.activities.filter(
            (a) => a.name !== "Castle",
          ),
        },
        today,
      );
      await waitUntilWaiting(1);
      const accept = acceptPlanB(ownerToken, response.requestId, {
        optionId: response.options[0].id,
        now,
      });
      await waitUntilWaiting(2);
      release();
      await blocker;

      const [edited, accepted] = await Promise.all([edit, accept]);
      expect(edited.kind).toBe("saved");
      expect(accepted.kind).toBe("ok");
      // The edit came first (Castle deleted, link emptied), so the accept added its place as a new row.
      const rows = await todaysRows(tripId);
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({
        name: response.options[0].name,
        isPlanB: true,
      });
      expect(rows[0].id).not.toBe(castle.id);
    });
    it("an edit that moves the trip start past today while an accept waits: the accept is refused, the trip stays readable", async () => {
      const { ownerToken, tripId } = await newTrip();
      const response = await plan(ownerToken);
      const current = await getTripByOwnerToken(ownerToken);
      if (!current) throw new Error("trip gone");

      // A blocker holds the trip row: the edit queues first, then the accept (which has already
      // read the old dates, with today still a trip day). Released, the edit moves the start
      // to tomorrow before the accept gets the lock.
      let release = () => {};
      const released = new Promise<void>((resolve) => (release = resolve));
      let held = () => {};
      const isHeld = new Promise<void>((resolve) => (held = resolve));
      const blocker = getDb().transaction(async (tx) => {
        await tx
          .select()
          .from(trips)
          .where(eq(trips.id, tripId))
          .for("no key update");
        held();
        await released;
      });
      await isHeld;

      const edit = updateTrip(
        ownerToken,
        {
          ...current.trip,
          startDate: "2030-06-15",
          activities: current.trip.activities.filter((a) => a.day !== today),
        },
        today,
      );
      await waitUntilWaiting(1);
      const accept = acceptPlanB(ownerToken, response.requestId, {
        optionId: response.options[0].id,
        now,
      });
      await waitUntilWaiting(2);
      release();
      await blocker;

      const [edited, accepted] = await Promise.all([edit, accept]);
      expect(edited.kind).toBe("saved");
      expect(accepted).toEqual({ kind: "outside_trip_dates" });
      expect(await todaysRows(tripId)).toHaveLength(0);
      const read = await getTripByOwnerToken(ownerToken);
      expect(getTripResponseSchema.safeParse(read).success).toBe(true);
    });
    /** The owner moves one activity (found by name) to another day: an edit by ID. */
    async function moveTo(ownerToken: string, name: string, day: string) {
      const current = await getTripByOwnerToken(ownerToken);
      if (!current) throw new Error("trip gone");
      const result = await updateTrip(
        ownerToken,
        {
          ...current.trip,
          activities: current.trip.activities.map((a) =>
            a.name === name ? { ...a, day } : a,
          ),
        },
        today,
      );
      expect(result.kind).toBe("saved");
    }
    const allRows = (tripId: string) =>
      getDb().select().from(activities).where(eq(activities.tripId, tripId));

    it("options shown, an edit moves the Castle to tomorrow, accept: tomorrow's Castle stays, the choice is added for today", async () => {
      const { ownerToken, tripId } = await newTrip();
      const response = await plan(ownerToken);
      await moveTo(ownerToken, "Castle", "2030-06-15");

      const accepted = await acceptPlanB(ownerToken, response.requestId, {
        optionId: response.options[0].id,
        now,
      });

      expect(accepted.kind).toBe("ok");
      const rows = await allRows(tripId);
      expect(rows).toContainEqual(
        expect.objectContaining({
          name: "Castle",
          day: "2030-06-15",
          isPlanB: false,
        }),
      );
      expect(rows.filter((r) => r.day === today)).toEqual([
        expect.objectContaining({
          name: response.options[0].name,
          isPlanB: true,
        }),
      ]);
    });

    it("an edit moves the Castle to tomorrow while Plan B searches: the request answers 'plan changed' and saves nothing", async () => {
      const { ownerToken, tripId } = await newTrip();
      const slow: PlanBProviders = {
        ...providers,
        findCandidates: async (...args) => {
          await moveTo(ownerToken, "Castle", "2030-06-15");
          return providers.findCandidates(...args);
        },
      };

      const result = await requestPlanB(ownerToken, request, slow);

      expect(result).toEqual({
        kind: "invalid",
        path: "affectedActivity",
        message: "Your plan changed while we were looking. Please try again.",
      });
      expect(
        await getDb()
          .select()
          .from(planBRequests)
          .where(eq(planBRequests.tripId, tripId)),
      ).toHaveLength(0);
    });

    it("accept, an edit moves that choice to the 16th, choose another card: the moved activity stays, the new choice is added for today", async () => {
      const { ownerToken, tripId } = await newTrip();
      const response = await plan(ownerToken);
      const [first, second] = response.options;
      expect(
        (
          await acceptPlanB(ownerToken, response.requestId, {
            optionId: first.id,
            now,
          })
        ).kind,
      ).toBe("ok");
      await moveTo(ownerToken, first.name, "2030-06-16");

      expect(
        (
          await acceptPlanB(ownerToken, response.requestId, {
            optionId: second.id,
            now,
          })
        ).kind,
      ).toBe("ok");

      const rows = await allRows(tripId);
      expect(rows).toContainEqual(
        expect.objectContaining({ name: first.name, day: "2030-06-16" }),
      );
      expect(rows.filter((r) => r.day === today)).toEqual([
        expect.objectContaining({ name: second.name, isPlanB: true }),
      ]);
    });

    it("a refresh after a choice that an edit moved to another day names no activity (Plan B only replaces today's)", async () => {
      const { ownerToken } = await newTrip();
      const response = await plan(ownerToken);
      const [first] = response.options;
      expect(
        (
          await acceptPlanB(ownerToken, response.requestId, {
            optionId: first.id,
            now,
          })
        ).kind,
      ).toBe("ok");
      await moveTo(ownerToken, first.name, "2030-06-16");

      const refreshed = await requestPlanB(
        ownerToken,
        { ...request, refreshOfRequestId: response.requestId },
        providers,
      );

      expect(refreshed.kind).toBe("ok");
      if (refreshed.kind !== "ok") return;
      const [saved] = await getDb()
        .select()
        .from(planBRequests)
        .where(eq(planBRequests.id, refreshed.response.requestId));
      expect(saved.affectedActivityId).toBeNull();
    });

    it("a pop-up left open overnight: confirming the next morning never changes yesterday's activity", async () => {
      const { ownerToken, tripId } = await newTrip();
      const response = await plan(ownerToken); // on the 14th, for the Castle
      const nextMorning = { day: "2030-06-15", time: "08:00" };

      const accepted = await acceptPlanB(ownerToken, response.requestId, {
        optionId: response.options[0].id,
        now: nextMorning,
      });

      expect(accepted.kind).toBe("ok");
      const rows = await allRows(tripId);
      expect(rows).toContainEqual(
        expect.objectContaining({
          name: "Castle",
          day: today,
          time: "10:00",
          isPlanB: false,
        }),
      );
      expect(rows).toContainEqual(
        expect.objectContaining({
          name: response.options[0].name,
          day: "2030-06-15",
          isPlanB: true,
        }),
      );
    });
    for (const change of ["moved to tomorrow", "deleted"] as const) {
      it(`the Castle is ${change}, the recovered search names today's next activity (Lunch): Confirm replaces Lunch, the Castle stays as the edit left it`, async () => {
        const lunch: Activity = {
          day: today,
          time: "13:00",
          name: "Lunch",
          type: "unknown",
          isPlanB: false,
        };
        const { ownerToken, tripId } = await newTrip([lunch]);
        const lunchRow = (await todaysRows(tripId)).find(
          (r) => r.name === "Lunch",
        )!;
        const first = await plan(ownerToken); // the session starts about the Castle

        const current = await getTripByOwnerToken(ownerToken);
        if (!current) throw new Error("trip gone");
        const edit = await updateTrip(
          ownerToken,
          {
            ...current.trip,
            activities:
              change === "deleted"
                ? current.trip.activities.filter((a) => a.name !== "Castle")
                : current.trip.activities.map((a) =>
                    a.name === "Castle" ? { ...a, day: "2030-06-15" } : a,
                  ),
          },
          today,
        );
        expect(edit.kind).toBe("saved");

        // "Show other options" after the reload: no activity named, so the next one today.
        const recovered = await requestPlanB(
          ownerToken,
          { ...request, refreshOfRequestId: first.requestId },
          {
            ...providers,
            // A refresh never shows the same places again: three more to find.
            findCandidates: async () => [
              ...places,
              place("p-museum2", "museum"),
              place("p-cafe2", "cafe"),
              place("p-cinema2", "cinema"),
            ],
          },
        );
        if (recovered.kind !== "ok") throw new Error(recovered.kind);

        const confirmed = await acceptPlanB(
          ownerToken,
          recovered.response.requestId,
          {
            optionId: recovered.response.options[0].id,
            now,
          },
        );

        expect(confirmed.kind).toBe("ok");
        const rows = await allRows(tripId);
        // Today: only the choice, in Lunch's row (replaced by ID).
        expect(rows.filter((r) => r.day === today)).toEqual([
          expect.objectContaining({
            id: lunchRow.id,
            name: recovered.response.options[0].name,
            isPlanB: true,
          }),
        ]);
        // Tomorrow: the moved Castle, untouched (or nothing, when it was deleted).
        const castles = rows.filter((r) => r.name === "Castle");
        expect(castles).toEqual(
          change === "deleted"
            ? []
            : [
                expect.objectContaining({
                  day: "2030-06-15",
                  time: "10:00",
                  isPlanB: false,
                }),
              ],
        );

        // Changing the choice in the same session still updates that one row.
        const changed = await acceptPlanB(
          ownerToken,
          recovered.response.requestId,
          {
            optionId: recovered.response.options[1].id,
            now,
          },
        );
        expect(changed.kind).toBe("ok");
        expect((await allRows(tripId)).filter((r) => r.day === today)).toEqual([
          expect.objectContaining({
            id: lunchRow.id,
            name: recovered.response.options[1].name,
          }),
        ]);
      });
    }
  },
);
