import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { getDb } from "@/server/db/client";
import { isLocalDatabase } from "@/server/db/localDatabase";
import { activities, trips } from "@/server/db/schema";
import { editTripByOwnerTokenHash } from "@/server/db/tripQueries";
import { hashToken } from "@/server/tokens/hashToken";
import type { Trip } from "@/shared/trip";
import { editLimitMessages } from "@/shared/editLimits";
import { createTrip } from "./createTrip";
import { getTripByOwnerToken } from "./getTripByOwnerToken";
import { sampleTrip } from "./sampleTrip";
import { tripColumns } from "./tripToRows";
import { updateTripRequestSchema } from "@/shared/tripApi";
import { updateTrip } from "./updateTrip";

// Database test: runs against the LOCAL Supabase database only (see localDatabase.ts).
// sampleTrip: 14–16 June 2030, Castle 10:00 on the 14th, Boat tour (Plan B) on the 15th.
describe.skipIf(!isLocalDatabase(process.env.DATABASE_URL ?? ""))(
  "updateTrip (local Supabase)",
  () => {
    const marker = `update-trip-test-${randomUUID()}`;
    const named = (trip: Trip): Trip => ({
      ...trip,
      destination: { ...trip.destination, name: marker },
    });

    beforeAll(() => {
      vi.stubEnv("SHARE_TOKEN_SECRET", "test-secret-" + "x".repeat(32));
    });
    afterAll(async () => {
      await getDb().delete(trips).where(eq(trips.destinationName, marker));
      vi.unstubAllEnvs();
    });

    async function newTrip(trip: Trip = sampleTrip) {
      const tokens = await createTrip(named(trip));
      const read = await getTripByOwnerToken(tokens.ownerToken);
      if (!read) throw new Error("trip not saved");
      return { ...tokens, trip: read.trip };
    }
    const rowsOf = async (ownerToken: string) => {
      const [trip] = await getDb()
        .select()
        .from(trips)
        .where(eq(trips.ownerTokenHash, hashToken(ownerToken)));
      const rows = await getDb()
        .select()
        .from(activities)
        .where(eq(activities.tripId, trip.id))
        .orderBy(activities.day, activities.name);
      return { trip, rows };
    };

    it("saves the edit and answers the trip as saved: changed rows keep their ids, new ones get ids", async () => {
      const { ownerToken, trip } = await newTrip();
      const [castle, boat] = trip.activities;
      const edited: Trip = {
        ...trip,
        group: { adults: 3, childrenAges: [5, 8] },
        activities: [
          castle,
          { ...boat, time: "15:00" },
          {
            day: "2030-06-16",
            name: "Dinner",
            type: "unknown",
            isPlanB: false,
          },
        ],
      };

      const result = await updateTrip(ownerToken, edited, "2030-06-14");

      expect(result.kind).toBe("saved");
      if (result.kind !== "saved") return;
      expect(result.response.trip.group.adults).toBe(3);
      const byName = new Map(
        result.response.trip.activities.map((a) => [a.name, a]),
      );
      expect(byName.get("Castle")?.id).toBe(castle.id);
      expect(byName.get("Boat tour")).toMatchObject({
        id: boat.id,
        time: "15:00",
        isPlanB: true,
      });
      expect(byName.get("Dinner")?.id).toMatch(/^[0-9a-f-]{36}$/);
      expect(await getTripByOwnerToken(ownerToken)).toEqual(result.response);
    });

    it("deletes a stored activity the save no longer contains", async () => {
      const { ownerToken, trip } = await newTrip();
      const result = await updateTrip(
        ownerToken,
        { ...trip, activities: [trip.activities[0]] },
        "2030-06-14",
      );
      expect(result.kind).toBe("saved");
      const { rows } = await rowsOf(ownerToken);
      expect(rows.map((row) => row.id)).toEqual([trip.activities[0].id]);
    });

    it("C4: a new end date gives a new deletion date (REQ-4.4)", async () => {
      const { ownerToken, trip } = await newTrip();
      const result = await updateTrip(
        ownerToken,
        { ...trip, endDate: "2030-06-15" },
        "2030-06-14",
      );
      expect(result.kind === "saved" && result.response.deleteAfter).toBe(
        "2030-09-15",
      );
    });

    it("keeps the stored deletion switch and accommodation: the edit form has neither", async () => {
      const { ownerToken, trip } = await newTrip({
        ...sampleTrip,
        autoDeleteAfterTrip: true,
      });
      const result = await updateTrip(
        ownerToken,
        { ...trip, accommodation: undefined, autoDeleteAfterTrip: false },
        "2030-06-14",
      );
      expect(result.kind).toBe("saved");
      if (result.kind !== "saved") return;
      expect(result.response.trip.autoDeleteAfterTrip).toBe(true);
      expect(result.response.trip.accommodation).toEqual(
        sampleTrip.accommodation,
      );
      expect(result.response.deleteAfter).toBe("2030-07-16"); // end + 30 days, switch still on
    });

    it("refuses a change to a past day and writes nothing", async () => {
      const { ownerToken, trip } = await newTrip();
      const before = await rowsOf(ownerToken);
      const changed = { ...trip.activities[0], time: "11:00" };

      const result = await updateTrip(
        ownerToken,
        {
          ...trip,
          group: { adults: 4, childrenAges: [] },
          activities: [changed, trip.activities[1]],
        },
        "2030-06-15",
      );

      expect(result).toEqual({
        kind: "refused",
        issues: [
          { path: "activities.0.day", message: editLimitMessages.pastChanged },
        ],
      });
      expect(await rowsOf(ownerToken)).toEqual(before);
    });

    it("B4: an activity deleted on another phone meanwhile comes back as a new row (last save wins)", async () => {
      const { ownerToken, trip } = await newTrip();
      const boat = trip.activities[1];
      // The partner's phone deletes the Boat tour first ...
      await updateTrip(
        ownerToken,
        { ...trip, activities: [trip.activities[0]] },
        "2030-06-14",
      );
      // ... then Julia saves her older copy, which still has it.
      const result = await updateTrip(ownerToken, trip, "2030-06-14");

      expect(result.kind).toBe("saved");
      const { rows } = await rowsOf(ownerToken);
      const again = rows.find((row) => row.name === "Boat tour");
      expect(again).toBeDefined();
      expect(again?.id).not.toBe(boat.id);
    });

    it("an activity id sent in upper case still updates its own row (same id)", async () => {
      const { ownerToken, trip } = await newTrip();
      const boat = trip.activities[1];
      const shouted = { ...boat, id: boat.id?.toUpperCase(), time: "15:00" };

      // Through the route's schema, as a real request would arrive.
      const body = updateTripRequestSchema.parse({
        ...trip,
        activities: [trip.activities[0], shouted],
      });
      const result = await updateTrip(ownerToken, body, "2030-06-14");

      expect(result.kind).toBe("saved");
      const { rows } = await rowsOf(ownerToken);
      expect(rows.find((row) => row.name === "Boat tour")).toMatchObject({
        id: boat.id,
        time: "15:00",
      });
    });

    it("the last save wins: ten saves at the same moment leave one consistent trip", async () => {
      const { ownerToken, trip } = await newTrip();
      const saves = Array.from({ length: 10 }, (_, index) =>
        updateTrip(
          ownerToken,
          {
            ...trip,
            group: { adults: index + 1, childrenAges: [] },
            activities: [
              ...trip.activities,
              {
                day: "2030-06-16",
                name: `Dinner ${index}`,
                type: "unknown",
                isPlanB: false,
              },
            ],
          },
          "2030-06-14",
        ),
      );
      const results = await Promise.all(saves);

      expect(results.every((result) => result.kind === "saved")).toBe(true);
      const { trip: row, rows } = await rowsOf(ownerToken);
      // One save's version, whole: its own dinner and the two original activities, unchanged ids.
      const dinners = rows.filter((r) => r.name.startsWith("Dinner"));
      expect(dinners).toHaveLength(1);
      expect(dinners[0].name).toBe(`Dinner ${row.adults - 1}`);
      expect(rows.map((r) => r.id)).toEqual(
        expect.arrayContaining(trip.activities.map((a) => a.id)),
      );
      expect(rows).toHaveLength(3);
    });

    it("a broken server secret stops the edit BEFORE anything is written", async () => {
      const { ownerToken, trip } = await newTrip();
      const before = await rowsOf(ownerToken);
      vi.stubEnv("SHARE_TOKEN_SECRET", "too-short");
      try {
        await expect(
          updateTrip(ownerToken, { ...trip, transport: "car" }, "2030-06-14"),
        ).rejects.toThrow(/SHARE_TOKEN_SECRET/);
      } finally {
        vi.stubEnv("SHARE_TOKEN_SECRET", "test-secret-" + "x".repeat(32));
      }
      expect(await rowsOf(ownerToken)).toEqual(before);
    });

    it("C5: a save that fails halfway changes nothing (one transaction)", async () => {
      const { ownerToken, trip } = await newTrip();
      const before = await rowsOf(ownerToken);
      const [castleRow] = before.rows;

      // Trip columns and an update run first; the insert then breaks a database check
      // (a place name without its place id), so the whole edit must roll back.
      await expect(
        editTripByOwnerTokenHash(hashToken(ownerToken), (stored) => ({
          kind: "apply",
          plan: {
            columns: {
              ...tripColumns(trip, stored.trip.deleteAfter),
              adults: 9,
            },
            update: [
              { id: castleRow.id, row: { ...castleRow, name: "Changed" } },
            ],
            insert: [{ ...castleRow, placeId: null, name: "Broken" }],
            deleteIds: [],
          },
        })),
      ).rejects.toThrow();

      expect(await rowsOf(ownerToken)).toEqual(before);
      expect((await getTripByOwnerToken(ownerToken))?.trip).toEqual(trip);
    });

    it("C6: an id of another trip's activity never changes that trip", async () => {
      const julia = await newTrip();
      const other = await newTrip();
      const othersCastle = other.trip.activities[0];
      const otherBefore = await rowsOf(other.ownerToken);

      const result = await updateTrip(
        julia.ownerToken,
        { ...julia.trip, activities: [{ ...othersCastle, name: "Stolen" }] },
        "2030-06-14",
      );

      expect(result.kind).toBe("saved");
      expect(await rowsOf(other.ownerToken)).toEqual(otherBefore);
      const { rows } = await rowsOf(julia.ownerToken);
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ name: "Stolen" });
      expect(rows[0].id).not.toBe(othersCastle.id);
    });

    it("C7: an edit never changes the owner or share link", async () => {
      const { ownerToken, shareToken, trip } = await newTrip();
      const before = (await rowsOf(ownerToken)).trip;

      await updateTrip(ownerToken, { ...trip, transport: "car" }, "2030-06-14");

      const after = (await rowsOf(ownerToken)).trip;
      expect(after.ownerTokenHash).toBe(before.ownerTokenHash);
      expect(after.shareTokenHash).toBe(before.shareTokenHash);
      expect((await getTripByOwnerToken(ownerToken))?.shareToken).toBe(
        shareToken,
      );
    });

    it("D5: the share token or an unknown token can't edit (not found)", async () => {
      const { shareToken, trip } = await newTrip();
      expect(await updateTrip(shareToken, trip, "2030-06-14")).toEqual({
        kind: "not_found",
      });
      expect(await updateTrip("A".repeat(43), trip, "2030-06-14")).toEqual({
        kind: "not_found",
      });
      expect(await updateTrip("short", trip, "2030-06-14")).toEqual({
        kind: "not_found",
      });
    });
  },
);
