import { randomUUID } from "node:crypto";
import { and, eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { commitAccept } from "@/server/db/acceptQueries";
import { getDb } from "@/server/db/client";
import { rowToActivity } from "@/server/db/rowToTrip";
import { isLocalDatabase } from "@/server/db/localDatabase";
import {
  activities,
  events,
  options,
  planBRequests,
  trips,
} from "@/server/db/schema";
import { withRequestId } from "@/server/logging/requestContext";
import { hashToken } from "@/server/tokens/hashToken";
import { createTrip } from "@/server/trips/createTrip";
import { sampleTrip } from "@/server/trips/sampleTrip";
import type { Activity } from "@/shared/activity";
import type { Candidate } from "@/shared/candidate";
import type { Option } from "@/shared/option";
import type { PlanBRequest } from "@/shared/planBApi";
import { acceptPlanB } from "./acceptPlanB";
import { requestPlanB } from "./requestPlanB";
import type { PlanBProviders } from "./types";

// Database test: runs against the LOCAL Supabase database only (see localDatabase.ts).
describe.skipIf(!isLocalDatabase(process.env.DATABASE_URL ?? ""))(
  "acceptPlanB (local Supabase)",
  () => {
    const marker = `plan-b-accept-${randomUUID()}`;

    const place = (
      placeId: string,
      category: string,
      name: string,
    ): Candidate => ({
      placeId,
      name,
      category,
      location: { lat: 49.4, lng: 8.69 },
      openingHoursToday: { opensAt: "08:00", closesAt: "22:00" },
    });
    const places = [
      place("p-museum", "museum", "Technik Museum"),
      place("p-park", "park", "Schlosspark"),
      place("p-cafe", "cafe", "Cafe Central"),
      place("p-cinema", "cinema", "Kino Mitte"),
      place("p-cafe2", "cafe", "Cafe Zwei"),
      place("p-cinema2", "cinema", "Kino Zwei"),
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
    const now = { day: "2030-06-14", time: "09:05" };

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

    /** What the confirmation shows for an activity: id, day, time, name, place (decision #46). */
    const shownAs = (
      a:
        | {
            id?: string;
            day: string;
            time?: string | null;
            name: string;
            place?: {
              name: string;
              placeId: string;
              location: { lat: number; lng: number };
            };
          }
        | null
        | undefined,
    ) =>
      a?.id
        ? {
            id: a.id,
            day: a.day,
            ...(a.time ? { time: a.time } : {}),
            name: a.name,
            ...(a.place ? { place: a.place } : {}),
          }
        : null;
    /** A stored row as the confirmation would show it now. */
    const rowShownAs = async (id: string) => {
      const [row] = await getDb()
        .select()
        .from(activities)
        .where(eq(activities.id, id));
      return row ? shownAs(rowToActivity(row)) : null;
    };
    /**
     * What an honest screen would show and send as the replacement (REQ-2.6, decision #46): the
     * session's chosen Plan B activity, else the tapped request's own activity, as stored now.
     */
    async function shownTarget(requestId: string) {
      const [self] = await getDb()
        .select()
        .from(planBRequests)
        .where(eq(planBRequests.id, requestId));
      if (!self) return null;
      let root = self;
      for (let step = 0; root.refreshOfRequestId && step < 4; step += 1) {
        const [parent] = await getDb()
          .select()
          .from(planBRequests)
          .where(eq(planBRequests.id, root.refreshOfRequestId));
        if (!parent) break;
        root = parent;
      }
      const id = root.acceptedActivityId ?? self.affectedActivityId;
      return id ? rowShownAs(id) : null;
    }

    /** A fresh trip per test, so tests never share state. */
    async function newTrip(extraActivities: Activity[] = []) {
      const created = await createTrip({
        ...sampleTrip,
        destination: { ...sampleTrip.destination, name: marker },
        activities: [...sampleTrip.activities, ...extraActivities],
      });
      const [row] = await getDb()
        .select()
        .from(trips)
        .where(eq(trips.ownerTokenHash, hashToken(created.ownerToken)));
      return {
        ...created,
        tripId: row.id,
        anonymousTripId: row.anonymousTripId,
      };
    }

    async function plan(
      ownerToken: string,
      overrides: Partial<PlanBRequest> = {},
    ) {
      const result = await requestPlanB(
        ownerToken,
        { ...request, ...overrides },
        providers,
      );
      if (result.kind !== "ok") throw new Error(`plan: ${result.kind}`);
      return result.response;
    }

    const rowsOf = (tripId: string) =>
      getDb()
        .select()
        .from(activities)
        .where(eq(activities.tripId, tripId))
        .orderBy(activities.day, activities.name);
    const acceptedEvents = (requestId: string) =>
      getDb()
        .select()
        .from(events)
        .where(
          and(
            eq(events.requestId, requestId),
            eq(events.type, "plan_b_accepted"),
          ),
        );

    it("replaces the affected activity BY ID with the option, marked Plan B, and leaves the others unchanged", async () => {
      const trip = await newTrip();
      const before = await rowsOf(trip.tripId);
      const castle = before.find((row) => row.name === "Castle")!;
      const boat = before.find((row) => row.name === "Boat tour")!;
      const response = await plan(trip.ownerToken);
      const option = response.options[0];

      const result = await acceptPlanB(trip.ownerToken, response.requestId, {
        optionId: option.id,
        now,
        affectedActivity: await shownTarget(response.requestId),
      });

      expect(result.kind).toBe("ok");
      const after = await rowsOf(trip.tripId);
      expect(after).toHaveLength(before.length);
      const replaced = after.find((row) => row.id === castle.id)!;
      expect(replaced).toMatchObject({
        day: now.day,
        time: now.time,
        name: option.name,
        placeName: option.name,
        placeId: option.placeId,
        isPlanB: true,
      });
      expect(replaced.type).not.toBe("outdoor"); // from the category, not the old activity
      expect(after.find((row) => row.id === boat.id)).toEqual(boat);
      if (result.kind === "ok") {
        expect(result.activity).toMatchObject({
          name: option.name,
          isPlanB: true,
          day: now.day,
          time: now.time,
        });
      }
    });

    /** Saves one more option (with an exact category) for a request, as the engine would have. */
    async function addOption(
      requestId: string,
      base: Option,
      category: string,
    ) {
      const added: Option = {
        ...base,
        id: randomUUID(),
        placeId: `p-${category}`,
        name: `Test ${category}`,
        category,
      };
      await getDb().insert(options).values({
        id: added.id,
        requestId,
        placeId: added.placeId,
        category,
        option: added,
      });
      return added;
    }

    it("sets the type from the place category: park is outdoor, museum is indoor (exact categories, no fallback)", async () => {
      const trip = await newTrip();
      const response = await plan(trip.ownerToken);
      const park = await addOption(
        response.requestId,
        response.options[0],
        "park",
      );
      const museum = await addOption(
        response.requestId,
        response.options[0],
        "museum",
      );
      const typeOfPlanBRow = async () =>
        (await rowsOf(trip.tripId)).find(
          (row) => row.isPlanB && row.name.startsWith("Test "),
        )!.type;

      expect(
        (await accept(trip.ownerToken, response.requestId, park.id)).kind,
      ).toBe("ok");
      expect(await typeOfPlanBRow()).toBe("outdoor");
      expect(
        (await accept(trip.ownerToken, response.requestId, museum.id)).kind,
      ).toBe("ok");
      expect(await typeOfPlanBRow()).toBe("indoor");
    });

    it("adds the option when no activity was affected, and changes nothing else", async () => {
      const trip = await newTrip();
      const before = await rowsOf(trip.tripId);
      // 2030-06-16 has no activities.
      const day = "2030-06-16";
      const response = await plan(trip.ownerToken, {
        now: { day, time: "09:00" },
      });
      const result = await acceptPlanB(trip.ownerToken, response.requestId, {
        optionId: response.options[0].id,
        now: { day, time: "09:10" },
        affectedActivity: await shownTarget(response.requestId),
      });
      expect(result.kind).toBe("ok");
      const after = await rowsOf(trip.tripId);
      expect(after).toHaveLength(before.length + 1);
      for (const row of before) {
        expect(after.find((r) => r.id === row.id)).toEqual(row);
      }
      const added = after.find((row) => !before.some((b) => b.id === row.id))!;
      expect(added).toMatchObject({ day, time: "09:10", isPlanB: true });
    });

    it("adds the option when the affected activity was deleted in the meantime", async () => {
      const trip = await newTrip();
      const response = await plan(trip.ownerToken);
      await getDb()
        .delete(activities)
        .where(
          and(
            eq(activities.tripId, trip.tripId),
            eq(activities.name, "Castle"),
          ),
        );
      const result = await acceptPlanB(trip.ownerToken, response.requestId, {
        optionId: response.options[0].id,
        now,
        affectedActivity: await shownTarget(response.requestId),
      });
      expect(result.kind).toBe("ok");
      const after = await rowsOf(trip.tripId);
      expect(after.map((row) => row.name).sort()).toEqual(
        ["Boat tour", response.options[0].name].sort(),
      );
    });

    it("saves the affected activity's row ID with the request", async () => {
      const trip = await newTrip();
      const response = await plan(trip.ownerToken);
      const [saved] = await getDb()
        .select()
        .from(planBRequests)
        .where(eq(planBRequests.id, response.requestId));
      const [castle] = await getDb()
        .select()
        .from(activities)
        .where(
          and(
            eq(activities.tripId, trip.tripId),
            eq(activities.name, "Castle"),
          ),
        );
      expect(saved.affectedActivityId).toBe(castle.id);
    });

    it("writes exactly one anonymous plan_b_accepted event with the request and option IDs", async () => {
      const trip = await newTrip();
      const response = await plan(trip.ownerToken);
      const option = response.options[1];
      await acceptPlanB(trip.ownerToken, response.requestId, {
        optionId: option.id,
        now,
        affectedActivity: await shownTarget(response.requestId),
      });
      const found = await acceptedEvents(response.requestId);
      expect(found).toHaveLength(1);
      expect(found[0]).toMatchObject({
        optionId: option.id,
        anonymousTripId: trip.anonymousTripId,
      });
      // No trip content: only IDs and a type.
      const text = JSON.stringify(found[0]);
      expect(text).not.toContain(option.name);
      expect(text).not.toContain("Castle");
    });

    it("a double tap (one after the other) gives the same answer and changes nothing the second time", async () => {
      const trip = await newTrip();
      const response = await plan(trip.ownerToken);
      const input = {
        optionId: response.options[0].id,
        now,
        affectedActivity: shownAs(response.affectedActivity),
      };
      const first = await acceptPlanB(
        trip.ownerToken,
        response.requestId,
        input,
      );
      const afterFirst = await rowsOf(trip.tripId);
      const second = await acceptPlanB(
        trip.ownerToken,
        response.requestId,
        input,
      );
      expect(second).toEqual(first);
      expect(await rowsOf(trip.tripId)).toEqual(afterFirst);
      expect(await acceptedEvents(response.requestId)).toHaveLength(1);
    });

    it("two taps at the same moment: both succeed, one activity change, one event", async () => {
      const trip = await newTrip();
      const before = await rowsOf(trip.tripId);
      const response = await plan(trip.ownerToken, {
        now: { day: "2030-06-16", time: "09:00" },
      });
      const input = {
        optionId: response.options[0].id,
        now: { day: "2030-06-16", time: "09:10" },
        affectedActivity: shownAs(response.affectedActivity),
      };
      const [a, b] = await Promise.all([
        acceptPlanB(trip.ownerToken, response.requestId, input),
        acceptPlanB(trip.ownerToken, response.requestId, input),
      ]);
      expect(a.kind).toBe("ok");
      expect(b.kind).toBe("ok");
      expect(await rowsOf(trip.tripId)).toHaveLength(before.length + 1);
      expect(await acceptedEvents(response.requestId)).toHaveLength(1);
    });

    /** The one Plan B row of a day that had no activity. */
    const planBRowsOn = async (tripId: string, day: string) =>
      (await rowsOf(tripId)).filter((row) => row.isPlanB && row.day === day);
    const accept = async (
      ownerToken: string,
      requestId: string,
      optionId: string,
      at = now,
    ) =>
      acceptPlanB(ownerToken, requestId, {
        optionId,
        now: at,
        affectedActivity: await shownTarget(requestId),
      });

    it("changing the choice (A then B) changes the SAME activity row, never adds a second, and does not bring the original back", async () => {
      const trip = await newTrip();
      const before = await rowsOf(trip.tripId);
      const castle = before.find((row) => row.name === "Castle")!;
      const response = await plan(trip.ownerToken);
      const [a, b] = response.options;

      await accept(trip.ownerToken, response.requestId, a.id);
      const second = await accept(trip.ownerToken, response.requestId, b.id, {
        day: now.day,
        time: "09:20",
      });

      expect(second.kind).toBe("ok");
      const after = await rowsOf(trip.tripId);
      expect(after).toHaveLength(before.length);
      expect(after.find((row) => row.id === castle.id)).toMatchObject({
        name: b.name,
        placeId: b.placeId,
        time: "09:20", // the time of the new tap
        isPlanB: true,
      });
      expect(after.some((row) => row.name === "Castle")).toBe(false);
      // Each choice is an anonymous event with its own option ID.
      const found = await acceptedEvents(response.requestId);
      expect(found.map((event) => event.optionId).sort()).toEqual(
        [a.id, b.id].sort(),
      );
    });

    it("A, then B, then A again: the same row ends up with A", async () => {
      const trip = await newTrip();
      const response = await plan(trip.ownerToken);
      const [a, b] = response.options;
      for (const option of [a, b, a]) {
        expect(
          (await accept(trip.ownerToken, response.requestId, option.id)).kind,
        ).toBe("ok");
      }
      const rows = (await rowsOf(trip.tripId)).filter((row) => row.isPlanB);
      expect(rows.filter((row) => row.name === a.name)).toHaveLength(1);
      expect(rows.some((row) => row.name === b.name)).toBe(false);
    });

    it("on a day without activities, changing the choice still leaves ONE Plan B activity", async () => {
      const trip = await newTrip();
      const day = "2030-06-16";
      const response = await plan(trip.ownerToken, {
        now: { day, time: "09:00" },
      });
      const [a, b] = response.options;
      await accept(trip.ownerToken, response.requestId, a.id, {
        day,
        time: "09:10",
      });
      await accept(trip.ownerToken, response.requestId, b.id, {
        day,
        time: "09:15",
      });
      const rows = await planBRowsOn(trip.tripId, day);
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ name: b.name, time: "09:15" });
    });

    it("the same option again changes nothing, writes no new event and returns the saved activity", async () => {
      const trip = await newTrip();
      const response = await plan(trip.ownerToken);
      const [a, b] = response.options;
      await accept(trip.ownerToken, response.requestId, a.id);
      await accept(trip.ownerToken, response.requestId, b.id);
      const rows = await rowsOf(trip.tripId);
      const events1 = await acceptedEvents(response.requestId);

      const again = await accept(trip.ownerToken, response.requestId, b.id, {
        day: now.day,
        time: "11:59", // a later tap must not move the activity
      });
      expect(again.kind).toBe("ok");
      if (again.kind === "ok") expect(again.activity.name).toBe(b.name);
      if (again.kind === "ok") expect(again.activity.time).toBe(now.time);
      expect(await rowsOf(trip.tripId)).toEqual(rows);
      expect(await acceptedEvents(response.requestId)).toHaveLength(
        events1.length,
      );
    });

    it("works across 'Show other options': any card of any set in the session can be chosen, always the same row", async () => {
      const trip = await newTrip();
      const day = "2030-06-16";
      const at = (time: string) => ({ day, time });
      const first = await plan(trip.ownerToken, { now: at("09:00") });
      const a = first.options[0];
      await accept(trip.ownerToken, first.requestId, a.id, at("09:10"));

      // Refreshing after a choice is allowed again.
      const second = await plan(trip.ownerToken, {
        now: at("09:12"),
        refreshOfRequestId: first.requestId,
      });
      const b = second.options[0];
      await accept(trip.ownerToken, second.requestId, b.id, at("09:15"));
      expect((await planBRowsOn(trip.tripId, day))[0].name).toBe(b.name);

      // Back to a card of the EARLIER set.
      const back = await accept(
        trip.ownerToken,
        first.requestId,
        a.id,
        at("09:20"),
      );
      expect(back.kind).toBe("ok");
      const rows = await planBRowsOn(trip.tripId, day);
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ name: a.name, time: "09:20" });
    });

    it("the first choice may come from a refreshed set: it still replaces the activity the session was about", async () => {
      const trip = await newTrip();
      const castle = (await rowsOf(trip.tripId)).find(
        (row) => row.name === "Castle",
      )!;
      const first = await plan(trip.ownerToken);
      const second = await plan(trip.ownerToken, {
        refreshOfRequestId: first.requestId,
      });
      await accept(trip.ownerToken, second.requestId, second.options[0].id);
      const rows = await rowsOf(trip.tripId);
      expect(rows.find((row) => row.id === castle.id)).toMatchObject({
        name: second.options[0].name,
        isPlanB: true,
      });
    });

    it("two different choices at the same moment: the first is saved, the second is refused (its confirmation named the earlier choice); one consistent row (decision #46)", async () => {
      const trip = await newTrip();
      const day = "2030-06-16";
      const response = await plan(trip.ownerToken, {
        now: { day, time: "09:00" },
      });
      const [a, b, c] = response.options;
      await accept(trip.ownerToken, response.requestId, a.id, {
        day,
        time: "09:10",
      });
      const results = await Promise.all(
        [b, c].map((option) =>
          accept(trip.ownerToken, response.requestId, option.id, {
            day,
            time: "09:20",
          }),
        ),
      );
      // Both confirmations named the row as it was (choice A); whichever saves first changes it, so
      // the other no longer matches what it showed and is refused instead of overwriting.
      expect(results.map((r) => r.kind).sort()).toEqual(["invalid", "ok"]);
      const rows = await planBRowsOn(trip.tripId, day);
      expect(rows).toHaveLength(1);
      const [saved] = await getDb()
        .select()
        .from(planBRequests)
        .where(eq(planBRequests.id, response.requestId));
      const winner = [b, c][results.findIndex((r) => r.kind === "ok")];
      expect(saved.acceptedOptionId).toBe(winner.id);
      expect(rows[0].name).toBe(winner.name);
      expect(saved.acceptedActivityId).toBe(rows[0].id);
    });

    it("adds a new row when the activity of the earlier choice was deleted (also for the same option)", async () => {
      const trip = await newTrip();
      const day = "2030-06-16";
      const response = await plan(trip.ownerToken, {
        now: { day, time: "09:00" },
      });
      const [a, b] = response.options;
      await accept(trip.ownerToken, response.requestId, a.id, {
        day,
        time: "09:10",
      });
      await getDb()
        .delete(activities)
        .where(eq(activities.tripId, trip.tripId));
      expect(
        (
          await accept(trip.ownerToken, response.requestId, a.id, {
            day,
            time: "09:11",
          })
        ).kind,
      ).toBe("ok");
      expect(await planBRowsOn(trip.tripId, day)).toHaveLength(1);
      await getDb()
        .delete(activities)
        .where(eq(activities.tripId, trip.tripId));
      await accept(trip.ownerToken, response.requestId, b.id, {
        day,
        time: "09:12",
      });
      expect((await planBRowsOn(trip.tripId, day))[0].name).toBe(b.name);
    });

    it("a new Plan B session that replaced the same activity is overwritten by a late choice in the old session (the last choice wins)", async () => {
      const trip = await newTrip();
      const one = await plan(trip.ownerToken);
      await accept(trip.ownerToken, one.requestId, one.options[0].id);
      // A new session: the next upcoming activity today is the row the first session made.
      const two = await plan(trip.ownerToken, {
        now: { day: now.day, time: "09:01" },
      });
      await accept(trip.ownerToken, two.requestId, two.options[1].id);
      const before = await rowsOf(trip.tripId);
      await accept(trip.ownerToken, one.requestId, one.options[2].id);
      const after = await rowsOf(trip.tripId);
      expect(after).toHaveLength(before.length);
      expect(
        after.filter((row) => row.isPlanB && row.day === now.day),
      ).toHaveLength(1);
      expect(after.some((row) => row.name === one.options[2].name)).toBe(true);
    });

    it("an option that was not shown for this request is refused (another request, another trip)", async () => {
      const trip = await newTrip();
      const other = await newTrip();
      const mine = await plan(trip.ownerToken);
      const mineToo = await plan(trip.ownerToken);
      const theirs = await plan(other.ownerToken);
      const beforeMine = await rowsOf(trip.tripId);
      const beforeTheirs = await rowsOf(other.tripId);

      // An option of another request of the same trip.
      expect(
        await acceptPlanB(trip.ownerToken, mine.requestId, {
          optionId: mineToo.options[0].id,
          now,
          affectedActivity: await shownTarget(mine.requestId),
        }),
      ).toMatchObject({ kind: "invalid", path: "optionId" });
      // An option ID of another trip's request.
      expect(
        await acceptPlanB(trip.ownerToken, mine.requestId, {
          optionId: theirs.options[0].id,
          now,
          affectedActivity: await shownTarget(mine.requestId),
        }),
      ).toMatchObject({ kind: "invalid", path: "optionId" });
      // A made-up ID.
      expect(
        await acceptPlanB(trip.ownerToken, mine.requestId, {
          optionId: randomUUID(),
          now,
          affectedActivity: await shownTarget(mine.requestId),
        }),
      ).toMatchObject({ kind: "invalid", path: "optionId" });

      expect(await rowsOf(trip.tripId)).toEqual(beforeMine);
      expect(await rowsOf(other.tripId)).toEqual(beforeTheirs);
    });

    it("a request of another trip is refused and that trip is not touched", async () => {
      const trip = await newTrip();
      const other = await newTrip();
      const theirs = await plan(other.ownerToken);
      const beforeTheirs = await rowsOf(other.tripId);

      const result = await acceptPlanB(trip.ownerToken, theirs.requestId, {
        optionId: theirs.options[0].id,
        now,
        affectedActivity: await shownTarget(theirs.requestId),
      });
      expect(result).toMatchObject({ kind: "invalid", path: "requestId" });
      expect(await rowsOf(other.tripId)).toEqual(beforeTheirs);
      expect(await acceptedEvents(theirs.requestId)).toHaveLength(0);
    });

    it("applies isOfferedFor (F11): a clinic is refused for rain and accepted for sick", async () => {
      const trip = await newTrip();
      const clinic: Option = {
        ...(await plan(trip.ownerToken)).options[0],
        id: randomUUID(),
        placeId: "p-clinic",
        name: "Praxis Dr. Test",
        category: "clinic",
      };
      const rain = await plan(trip.ownerToken);
      const sick = await plan(trip.ownerToken, {
        disruption: { type: "sick" },
      });
      for (const requestId of [rain.requestId, sick.requestId]) {
        await getDb()
          .insert(options)
          .values({
            id: requestId === rain.requestId ? clinic.id : randomUUID(),
            requestId,
            placeId: clinic.placeId,
            category: "clinic",
            option: clinic,
          });
      }
      const [sickClinic] = await getDb()
        .select()
        .from(options)
        .where(
          and(
            eq(options.requestId, sick.requestId),
            eq(options.category, "clinic"),
          ),
        );
      const before = await rowsOf(trip.tripId);

      expect(
        await acceptPlanB(trip.ownerToken, rain.requestId, {
          optionId: clinic.id,
          now,
          affectedActivity: await shownTarget(rain.requestId),
        }),
      ).toMatchObject({ kind: "invalid", path: "optionId" });
      expect(await rowsOf(trip.tripId)).toEqual(before);

      const ok = await acceptPlanB(trip.ownerToken, sick.requestId, {
        optionId: sickClinic.id,
        now,
        affectedActivity: await shownTarget(sick.requestId),
      });
      expect(ok.kind).toBe("ok");
    });

    it("refuses a day that is not a trip day", async () => {
      const trip = await newTrip();
      const response = await plan(trip.ownerToken);
      const before = await rowsOf(trip.tripId);
      for (const day of ["2030-06-13", "2030-06-17"]) {
        expect(
          await acceptPlanB(trip.ownerToken, response.requestId, {
            optionId: response.options[0].id,
            now: { day, time: "09:05" },
            affectedActivity: await shownTarget(response.requestId),
          }),
        ).toEqual({ kind: "outside_trip_dates" });
      }
      expect(await rowsOf(trip.tripId)).toEqual(before);
    });

    it("answers not_found for a wrong token and after the trip was deleted", async () => {
      const trip = await newTrip();
      const response = await plan(trip.ownerToken);
      const input = {
        optionId: response.options[0].id,
        now,
        affectedActivity: shownAs(response.affectedActivity),
      };
      expect(
        await acceptPlanB("B".repeat(43), response.requestId, input),
      ).toEqual({ kind: "not_found" });
      expect(await acceptPlanB("nope", response.requestId, input)).toEqual({
        kind: "not_found",
      });
      await getDb().delete(trips).where(eq(trips.id, trip.tripId));
      expect(
        await acceptPlanB(trip.ownerToken, response.requestId, input),
      ).toEqual({ kind: "not_found" });
      expect(await acceptedEvents(response.requestId)).toHaveLength(0);
    });

    it("commitAccept reports 'gone' when the trip is deleted while accepting, and writes no event", async () => {
      const trip = await newTrip();
      const response = await plan(trip.ownerToken);
      const option = response.options[0];
      await getDb().delete(trips).where(eq(trips.id, trip.tripId));
      const result = await commitAccept({
        tripId: trip.tripId,
        anonymousTripId: trip.anonymousTripId,
        requestId: response.requestId,
        option,
        affectedActivity: shownAs(response.affectedActivity),
        activity: {
          day: now.day,
          time: now.time,
          name: option.name,
          type: "indoor",
          isPlanB: true,
        },
      });
      expect(result).toEqual({ kind: "gone" });
      expect(await acceptedEvents(response.requestId)).toHaveLength(0);
    });

    it("keeps the event after the trip is deleted (decision O1)", async () => {
      const trip = await newTrip();
      const response = await plan(trip.ownerToken);
      await acceptPlanB(trip.ownerToken, response.requestId, {
        optionId: response.options[0].id,
        now,
        affectedActivity: await shownTarget(response.requestId),
      });
      await getDb().delete(trips).where(eq(trips.id, trip.tripId));
      expect(await acceptedEvents(response.requestId)).toHaveLength(1);
    });

    it("the share link's view of the trip shows the Plan B activity (same rows)", async () => {
      const trip = await newTrip();
      const response = await plan(trip.ownerToken);
      const option = response.options[0];
      await acceptPlanB(trip.ownerToken, response.requestId, {
        optionId: option.id,
        now,
        affectedActivity: await shownTarget(response.requestId),
      });
      const [shared] = await getDb()
        .select()
        .from(trips)
        .where(eq(trips.shareTokenHash, hashToken(trip.shareToken)));
      const seen = await rowsOf(shared.id);
      expect(seen.find((row) => row.name === option.name)).toMatchObject({
        isPlanB: true,
        day: now.day,
        time: now.time,
      });
    });

    it("rolls everything back when a step fails: no activity change, request not marked accepted", async () => {
      const trip = await newTrip();
      const response = await plan(trip.ownerToken);
      const before = await rowsOf(trip.tripId);
      const option = response.options[0];
      await expect(
        commitAccept({
          tripId: trip.tripId,
          // Not a UUID: the event insert fails after the activity was changed.
          anonymousTripId: "not-a-uuid",
          requestId: response.requestId,
          option,
          affectedActivity: shownAs(response.affectedActivity),
          activity: {
            day: now.day,
            time: now.time,
            name: option.name,
            type: "indoor",
            isPlanB: true,
          },
        }),
      ).rejects.toThrow();
      expect(await rowsOf(trip.tripId)).toEqual(before);
      const [saved] = await getDb()
        .select()
        .from(planBRequests)
        .where(eq(planBRequests.id, response.requestId));
      expect(saved.acceptedOptionId).toBeNull();
    });

    const lunch: Activity = {
      day: "2030-06-14",
      time: "15:00",
      name: "Lunch",
      type: "indoor",
      isPlanB: false,
    };

    it("'Show other options' keeps working after a choice on a day WITH activities (the session's activity is kept by ID)", async () => {
      const trip = await newTrip([lunch]);
      const castle = (await rowsOf(trip.tripId)).find(
        (row) => row.name === "Castle",
      )!;
      const first = await plan(trip.ownerToken);
      expect(
        (await accept(trip.ownerToken, first.requestId, first.options[0].id))
          .kind,
      ).toBe("ok");
      const afterChoice = await rowsOf(trip.tripId);

      // 1. The caller still sends the activity as it was when the options were shown: it no longer
      //    exists under that name, but the refresh is about the session's activity.
      const withActivity = await requestPlanB(
        trip.ownerToken,
        {
          ...request,
          now: { day: now.day, time: "09:12" },
          affectedActivity: { day: now.day, time: "10:00", name: "Castle" },
          refreshOfRequestId: first.requestId,
        },
        providers,
      );
      expect(withActivity.kind).toBe("ok");
      if (withActivity.kind !== "ok") return;
      const [saved] = await getDb()
        .select()
        .from(planBRequests)
        .where(eq(planBRequests.id, withActivity.response.requestId));
      expect(saved.affectedActivityId).toBe(castle.id);

      // 2. The caller sends none: "the next upcoming activity" (Lunch at 15:00) must NOT be taken.
      const without = await requestPlanB(
        trip.ownerToken,
        {
          ...request,
          now: { day: now.day, time: "09:12" },
          refreshOfRequestId: withActivity.response.requestId,
        },
        providers,
      );
      expect(without.kind).toBe("ok");
      if (without.kind !== "ok") return;
      const [saved2] = await getDb()
        .select()
        .from(planBRequests)
        .where(eq(planBRequests.id, without.response.requestId));
      expect(saved2.affectedActivityId).toBe(castle.id);

      // Choosing from the refreshed set changes the same row; Lunch is untouched.
      // (The fake places run out after two sets, so the third set is empty: choose from the second.)
      const next = withActivity.response.options[0];
      expect(
        (
          await accept(
            trip.ownerToken,
            withActivity.response.requestId,
            next.id,
          )
        ).kind,
      ).toBe("ok");
      const after = await rowsOf(trip.tripId);
      expect(after).toHaveLength(afterChoice.length);
      expect(after.find((row) => row.id === castle.id)?.name).toBe(next.name);
      expect(after.find((row) => row.name === "Lunch")).toEqual(
        afterChoice.find((row) => row.name === "Lunch"),
      );
    });

    it("each set replaces its own activity: a set that names none adds its choice and leaves the Castle (decision #46)", async () => {
      const trip = await newTrip();
      const castle = (await rowsOf(trip.tripId)).find(
        (row) => row.name === "Castle",
      )!;
      const first = await plan(trip.ownerToken);
      const second = await plan(trip.ownerToken, {
        refreshOfRequestId: first.requestId,
      });
      await getDb()
        .update(planBRequests)
        .set({ affectedActivityId: null })
        .where(eq(planBRequests.id, second.requestId));
      const before = await rowsOf(trip.tripId);

      await accept(trip.ownerToken, second.requestId, second.options[0].id);

      const after = await rowsOf(trip.tripId);
      expect(after).toHaveLength(before.length + 1);
      expect(after.find((row) => row.id === castle.id)).toEqual(castle);
      expect(after).toContainEqual(
        expect.objectContaining({
          name: second.options[0].name,
          isPlanB: true,
        }),
      );
    });

    it("a refresh before any choice finds the same activity as the first request did (Castle at 09:00)", async () => {
      const trip = await newTrip();
      const castle = (await rowsOf(trip.tripId)).find(
        (row) => row.name === "Castle",
      )!;
      const first = await plan(trip.ownerToken);
      const second = await plan(trip.ownerToken, {
        refreshOfRequestId: first.requestId,
      });
      const [saved] = await getDb()
        .select()
        .from(planBRequests)
        .where(eq(planBRequests.id, second.requestId));
      expect(saved.affectedActivityId).toBe(castle.id);
    });

    it("before any choice a refresh works like a first request: an unknown activity is refused, the next upcoming one is taken when none is named", async () => {
      const trip = await newTrip([lunch]);
      const rows = await rowsOf(trip.tripId);
      const lunchRow = rows.find((row) => row.name === "Lunch")!;
      const first = await plan(trip.ownerToken);
      const at1030 = { day: now.day, time: "10:30" };

      // A named activity that is not on today's plan: 400, exactly as for a first request.
      const zoo = await requestPlanB(
        trip.ownerToken,
        {
          ...request,
          now: at1030,
          affectedActivity: { day: now.day, time: "11:00", name: "Zoo" },
          refreshOfRequestId: first.requestId,
        },
        providers,
      );
      expect(zoo).toMatchObject({ kind: "invalid", path: "affectedActivity" });

      // None named at 10:30: Castle (10:00) is past, so the next upcoming activity is Lunch.
      const omitted = await requestPlanB(
        trip.ownerToken,
        { ...request, now: at1030, refreshOfRequestId: first.requestId },
        providers,
      );
      expect(omitted.kind).toBe("ok");
      if (omitted.kind !== "ok") return;
      const [saved] = await getDb()
        .select()
        .from(planBRequests)
        .where(eq(planBRequests.id, omitted.response.requestId));
      expect(saved.affectedActivityId).toBe(lunchRow.id);
      expect(saved.affectedActivity?.name).toBe("Lunch");
    });

    it("before any choice a refresh may name the activity, as the first request did", async () => {
      const trip = await newTrip([lunch]);
      const first = await plan(trip.ownerToken);
      const named = await requestPlanB(
        trip.ownerToken,
        {
          ...request,
          affectedActivity: { day: now.day, time: "10:00", name: "Castle" },
          refreshOfRequestId: first.requestId,
        },
        providers,
      );
      expect(named.kind).toBe("ok");
    });

    it("after a choice a refresh ignores the caller's copy of the activity, even an unknown one", async () => {
      const trip = await newTrip();
      const castle = (await rowsOf(trip.tripId)).find(
        (row) => row.name === "Castle",
      )!;
      const first = await plan(trip.ownerToken);
      await accept(trip.ownerToken, first.requestId, first.options[0].id);
      const refresh = await requestPlanB(
        trip.ownerToken,
        {
          ...request,
          now: { day: now.day, time: "09:12" },
          affectedActivity: { day: now.day, time: "11:00", name: "Zoo" },
          refreshOfRequestId: first.requestId,
        },
        providers,
      );
      expect(refresh.kind).toBe("ok");
      if (refresh.kind !== "ok") return;
      const [saved] = await getDb()
        .select()
        .from(planBRequests)
        .where(eq(planBRequests.id, refresh.response.requestId));
      expect(saved.affectedActivityId).toBe(castle.id);
    });

    it("applies the Sick allow-list (F11): a museum on a sick request is refused; a cafe, a pharmacy and a clinic are accepted", async () => {
      const trip = await newTrip();
      const sick = await plan(trip.ownerToken, {
        disruption: { type: "sick" },
      });
      const base = sick.options[0];
      const museum = await addOption(sick.requestId, base, "museum");
      const before = await rowsOf(trip.tripId);
      expect(
        await accept(trip.ownerToken, sick.requestId, museum.id),
      ).toMatchObject({
        kind: "invalid",
        path: "optionId",
      });
      expect(await rowsOf(trip.tripId)).toEqual(before);
      expect(await acceptedEvents(sick.requestId)).toHaveLength(0);

      for (const category of ["cafe", "pharmacy", "clinic"]) {
        const allowed = await addOption(sick.requestId, base, category);
        expect(
          (await accept(trip.ownerToken, sick.requestId, allowed.id)).kind,
        ).toBe("ok");
      }
    });

    it("accepting while the trip is deleted at the same moment always ends as ok or not_found, never as an error", async () => {
      for (let round = 0; round < 12; round += 1) {
        const trip = await newTrip();
        const response = await plan(trip.ownerToken);
        const [accepted, deleted] = await Promise.allSettled([
          accept(trip.ownerToken, response.requestId, response.options[0].id),
          getDb().delete(trips).where(eq(trips.id, trip.tripId)),
        ]);
        expect(deleted.status).toBe("fulfilled");
        expect(accepted.status).toBe("fulfilled");
        if (accepted.status === "fulfilled") {
          expect(["ok", "not_found"]).toContain(accepted.value.kind);
        }
      }
    });

    it("never logs the token, its hash or any trip content (all log levels)", async () => {
      vi.stubEnv("LOG_LEVEL", "debug");
      const trip = await newTrip();
      const response = await plan(trip.ownerToken);
      const option = response.options[0];
      const lines: string[] = [];
      const spies = (["log", "warn", "error"] as const).map((method) =>
        vi.spyOn(console, method).mockImplementation((line: string) => {
          lines.push(String(line));
        }),
      );
      const shown = await shownTarget(response.requestId);
      await withRequestId("req-accept-log-test", () =>
        acceptPlanB(trip.ownerToken, response.requestId, {
          optionId: option.id,
          now,
          affectedActivity: shown,
        }),
      );
      spies.forEach((spy) => spy.mockRestore());
      vi.stubEnv("LOG_LEVEL", undefined);

      const text = lines.join("\n");
      expect(text).toContain("req-accept-log-test");
      expect(text).toContain("plan_b.accept");
      for (const secret of [
        trip.ownerToken,
        hashToken(trip.ownerToken),
        trip.shareToken,
        option.name,
        option.placeId,
        option.id,
        "Castle",
      ]) {
        expect(text).not.toContain(secret);
      }
    });
  },
);
