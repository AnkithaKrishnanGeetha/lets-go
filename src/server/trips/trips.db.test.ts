import { randomUUID } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { getDb } from "@/server/db/client";
import { isLocalDatabase } from "@/server/db/localDatabase";
import { activities, trips } from "@/server/db/schema";
import {
  insertTripWithActivities,
  readSnapshotOptions,
} from "@/server/db/tripQueries";
import { hashToken } from "@/server/tokens/hashToken";
import type { Trip } from "@/shared/trip";
import { createTrip } from "./createTrip";
import { getTripByOwnerToken } from "./getTripByOwnerToken";
import { sampleTrip } from "./sampleTrip";
import { tripToRows } from "./tripToRows";

// Database test: runs against the LOCAL Supabase database only (see localDatabase.ts).
describe.skipIf(!isLocalDatabase(process.env.DATABASE_URL ?? ""))(
  "createTrip and getTripByOwnerToken (local Supabase)",
  () => {
    // Unique per run, so cleanup only removes this run's own trips.
    const marker = `trips-test-${randomUUID()}`;
    const createdOwnerHashes: string[] = [];
    const tripNamed = (trip: Trip): Trip => ({
      ...trip,
      destination: { ...trip.destination, name: marker },
    });

    // The trip as read back, minus the row IDs the database added (checked on their own below).
    const withoutIds = (trip: Trip | undefined) =>
      trip && {
        ...trip,
        activities: trip.activities.map(({ id, ...rest }) => {
          expect(id).toMatch(/^[0-9a-f-]{36}$/);
          return rest;
        }),
      };

    async function create(trip: Trip) {
      const result = await createTrip(tripNamed(trip));
      createdOwnerHashes.push(hashToken(result.ownerToken));
      return result;
    }

    beforeAll(() => {
      vi.stubEnv("SHARE_TOKEN_SECRET", "test-secret-" + "x".repeat(32));
    });

    afterAll(async () => {
      await getDb().delete(trips).where(eq(trips.destinationName, marker));
      vi.unstubAllEnvs();
    });

    it("saves a trip and reads back the same trip with its deletion date and share token", async () => {
      const { ownerToken, shareToken } = await create(sampleTrip);

      const found = await getTripByOwnerToken(ownerToken);

      expect(found).not.toBeNull();
      expect(withoutIds(found?.trip)).toEqual(tripNamed(sampleTrip));
      expect(found?.deleteAfter).toBe("2030-09-16"); // end 16 Jun + 3 months
      expect(found?.shareToken).toBe(shareToken);
    });

    it("uses 30 days when automatic deletion is on", async () => {
      const { ownerToken } = await create({
        ...sampleTrip,
        autoDeleteAfterTrip: true,
      });
      expect((await getTripByOwnerToken(ownerToken))?.deleteAfter).toBe(
        "2030-07-16",
      );
    });

    it("stores only hashes: no stored value equals either token", async () => {
      const { ownerToken, shareToken } = await create(sampleTrip);
      const [row] = await getDb()
        .select()
        .from(trips)
        .where(eq(trips.ownerTokenHash, hashToken(ownerToken)));

      expect(row.ownerTokenHash).toBe(hashToken(ownerToken));
      expect(row.shareTokenHash).toBe(hashToken(shareToken));
      const everything = JSON.stringify(row);
      expect(everything).not.toContain(ownerToken);
      expect(everything).not.toContain(shareToken);
    });

    it("gives every trip different owner and share tokens", async () => {
      const first = await create(sampleTrip);
      const second = await create(sampleTrip);
      expect(first.ownerToken).not.toBe(second.ownerToken);
      expect(first.shareToken).not.toBe(second.shareToken);
      expect(first.ownerToken).not.toBe(first.shareToken);
    });

    it("opens the trip with shareToken null when the secret has changed, writes nothing, logs the error once, and recovers when the secret is restored", async () => {
      const { ownerToken, shareToken } = await create(sampleTrip);
      // The whole trip row and all its activities, to prove nothing is written.
      const snapshot = async () => {
        const [row] = await getDb()
          .select()
          .from(trips)
          .where(eq(trips.ownerTokenHash, hashToken(ownerToken)));
        const rows = await getDb()
          .select()
          .from(activities)
          .where(eq(activities.tripId, row.id));
        return { row, rows: rows.sort((a, b) => a.id.localeCompare(b.id)) };
      };
      const before = await snapshot();
      const errorLog = vi.spyOn(console, "error").mockImplementation(() => {});

      vi.stubEnv("SHARE_TOKEN_SECRET", "another-secret-" + "y".repeat(32));
      const whileChanged = await getTripByOwnerToken(ownerToken);
      const mismatchLines = errorLog.mock.calls.filter(([line]) =>
        String(line).includes('"event":"share_token_mismatch"'),
      );
      errorLog.mockRestore();

      expect(whileChanged?.shareToken).toBeNull();
      expect(withoutIds(whileChanged?.trip)).toEqual(tripNamed(sampleTrip)); // owner keeps the trip
      expect(mismatchLines).toHaveLength(1);
      expect(await snapshot()).toEqual(before); // nothing was written

      vi.stubEnv("SHARE_TOKEN_SECRET", "test-secret-" + "x".repeat(32));
      const restored = await getTripByOwnerToken(ownerToken);
      expect(restored?.shareToken).toBe(shareToken);
    });

    describe("reading a trip and its activities from one snapshot", () => {
      // Reads the trip, deletes it from ANOTHER connection, then reads its activities.
      async function readWithConcurrentDelete(
        ownerToken: string,
        snapshot: boolean,
      ) {
        const db = getDb();
        const run = async (reader: Pick<typeof db, "select">) => {
          const [trip] = await reader
            .select()
            .from(trips)
            .where(eq(trips.ownerTokenHash, hashToken(ownerToken)));
          await db.delete(trips).where(eq(trips.id, trip.id)); // another connection
          return reader
            .select()
            .from(activities)
            .where(eq(activities.tripId, trip.id));
        };
        return snapshot ? db.transaction(run, readSnapshotOptions) : run(db);
      }

      it("shows what happens without a snapshot: the activities vanish between the two reads", async () => {
        const { ownerToken } = await create(sampleTrip);
        expect(await readWithConcurrentDelete(ownerToken, false)).toHaveLength(
          0,
        );
      });

      it("keeps the activities when both reads share one read-only repeatable-read snapshot", async () => {
        const { ownerToken } = await create(sampleTrip);
        expect(await readWithConcurrentDelete(ownerToken, true)).toHaveLength(
          2,
        );
      });

      it("reads a trip with exactly that transaction setting", async () => {
        const { ownerToken } = await create(sampleTrip);
        const spy = vi.spyOn(getDb(), "transaction");

        const found = await getTripByOwnerToken(ownerToken);

        expect(found?.trip.activities).toHaveLength(2);
        expect(spy).toHaveBeenCalledTimes(1);
        expect(spy.mock.calls[0][1]).toEqual({
          isolationLevel: "repeatable read",
          accessMode: "read only",
        });
        spy.mockRestore();
      });
    });

    it("returns null for a well-formed token that belongs to no trip", async () => {
      expect(await getTripByOwnerToken("A".repeat(43))).toBeNull();
    });

    it("does not find a trip with its share token (only the owner token opens it)", async () => {
      const { shareToken } = await create(sampleTrip);
      expect(await getTripByOwnerToken(shareToken)).toBeNull();
    });

    it("saves a trip with no activities and no accommodation", async () => {
      const bare: Trip = {
        ...sampleTrip,
        accommodation: undefined,
        activities: [],
      };
      const { ownerToken } = await create(bare);
      const found = await getTripByOwnerToken(ownerToken);
      expect(found?.trip).toEqual(tripNamed(bare));
      expect("accommodation" in (found?.trip ?? {})).toBe(false);
    });

    it("returns activities ordered by day, then time with no-time last, then name", async () => {
      const activity = (day: string, name: string, time?: string) => ({
        day,
        ...(time && { time }),
        name,
        type: "unknown" as const,
        isPlanB: false,
      });
      const { ownerToken } = await create({
        ...sampleTrip,
        activities: [
          activity("2030-06-15", "Zoo"),
          activity("2030-06-14", "Lunch", "12:30"),
          activity("2030-06-14", "Dinner", "19:00"),
          activity("2030-06-14", "Walk"),
          activity("2030-06-14", "Breakfast", "08:00"),
          activity("2030-06-15", "Aquarium"),
        ],
      });

      const found = await getTripByOwnerToken(ownerToken);

      expect(found?.trip.activities.map((a) => a.name)).toEqual([
        "Breakfast",
        "Lunch",
        "Dinner",
        "Walk",
        "Aquarium",
        "Zoo",
      ]);
    });

    it("saves nothing when an activity cannot be saved (the whole save is rolled back)", async () => {
      const ownerHash = hashToken(randomUUID());
      const { tripRow, activityRows } = tripToRows(tripNamed(sampleTrip), {
        ownerTokenHash: ownerHash,
        shareTokenHash: hashToken(randomUUID()),
        deleteAfter: "2030-09-16",
      });
      const brokenActivity = { ...activityRows[0], day: "2030-02-30" }; // not a real date

      await expect(
        insertTripWithActivities(tripRow, [brokenActivity]),
      ).rejects.toThrow();

      const left = await getDb()
        .select()
        .from(trips)
        .where(eq(trips.ownerTokenHash, ownerHash));
      expect(left).toHaveLength(0);
    });

    it("deletes the activities with the trip", async () => {
      const { ownerToken } = await create(sampleTrip);
      const [row] = await getDb()
        .select()
        .from(trips)
        .where(eq(trips.ownerTokenHash, hashToken(ownerToken)));
      expect(
        await getDb()
          .select()
          .from(activities)
          .where(eq(activities.tripId, row.id)),
      ).toHaveLength(2);

      await getDb()
        .delete(trips)
        .where(inArray(trips.id, [row.id]));

      expect(
        await getDb()
          .select()
          .from(activities)
          .where(eq(activities.tripId, row.id)),
      ).toHaveLength(0);
    });
  },
);
