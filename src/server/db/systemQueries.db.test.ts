import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { isLocalDatabase } from "./localDatabase";
import {
  countMigrations,
  countPlanB,
  countTrips,
  planBRequestsPerDay,
  tripsSavedPerDay,
} from "./systemQueries";

// Database test: runs against the LOCAL Supabase database only (skipped otherwise; CI requires it).
// Other test files write trips and events at the same time, so this test uses dates nobody else
// uses: deletion dates in 1990 and creation times in 2099. Only its own rows fall in those ranges.
const url = process.env.DATABASE_URL ?? "";

const FUTURE_DAY = "2099-03-10";
const FUTURE_SINCE = new Date("2099-03-01T00:00:00Z");

describe.skipIf(!isLocalDatabase(url))(
  "system dashboard queries (local Supabase)",
  () => {
    let sql: postgres.Sql;
    const tripIds: string[] = [];
    const anonymousTripId = randomUUID();

    async function insertTrip(deleteAfter: string, createdAt?: string) {
      const [row] = await sql<{ id: string }[]>`
        insert into trips
          (owner_token_hash, share_token_hash, destination_name, destination_place_id,
           destination_lat, destination_lng, start_date, end_date, adults,
           transport, delete_after, created_at)
        values
          (${randomUUID()}, ${randomUUID()}, 'Test town', 'place-1', 48.1, 11.5,
           '1990-01-01', '1990-01-02', 2, 'car', ${deleteAfter},
           ${createdAt ?? new Date().toISOString()})
        returning id`;
      tripIds.push(row.id);
    }

    async function insertEvent(type: string, createdAt: string) {
      await sql`
        insert into events (type, anonymous_trip_id, request_id, created_at)
        values (${type}::event_type, ${anonymousTripId}, ${randomUUID()}, ${createdAt})`;
    }

    beforeAll(async () => {
      sql = postgres(url, { max: 1 });
      // Deletion dates: two up to and including 1990-01-08, two after it (the day after, and later).
      await insertTrip("1990-01-04");
      await insertTrip("1990-01-08");
      await insertTrip("1990-01-09");
      await insertTrip("1990-02-07");
      // Creation times: two on FUTURE_DAY, one 20 days before FUTURE_SINCE (outside the bars).
      await insertTrip("1990-06-01", `${FUTURE_DAY}T08:00:00Z`);
      await insertTrip("1990-06-01", `${FUTURE_DAY}T23:30:00Z`);
      await insertTrip("1990-06-01", "2099-02-09T12:00:00Z");
      await insertPlanBEvents();
    });

    // Two requests, one refresh and one accept, all on FUTURE_DAY.
    async function insertPlanBEvents() {
      await insertEvent("plan_b_requested", `${FUTURE_DAY}T09:00:00Z`);
      await insertEvent("plan_b_requested", `${FUTURE_DAY}T10:00:00Z`);
      await insertEvent("plan_b_refreshed", `${FUTURE_DAY}T10:05:00Z`);
      await insertEvent("plan_b_accepted", `${FUTURE_DAY}T10:10:00Z`);
    }

    afterAll(async () => {
      await sql`delete from trips where id = any(${tripIds})`;
      await sql`delete from events where anonymous_trip_id = ${anonymousTripId}`;
      await sql.end();
    });

    it("counts trips due for deletion up to and including the given day", async () => {
      const { dueForDeletion7d, stored } = await countTrips("1990-01-08");
      expect(dueForDeletion7d).toBe(2);
      expect(stored).toBeGreaterThanOrEqual(7);
    });

    it("counts trips saved per UTC day, only since the given time", async () => {
      expect(await tripsSavedPerDay(FUTURE_SINCE)).toEqual([
        { day: FUTURE_DAY, count: 2 },
      ]);
    });

    it("counts only Plan B requests per day (not refreshes or accepts)", async () => {
      expect(await planBRequestsPerDay(FUTURE_SINCE)).toEqual([
        { day: FUTURE_DAY, count: 2 },
      ]);
    });

    it("counts all-time Plan B requests and accepted options, not refreshes", async () => {
      // Other test files may write events at the same time, which would add to the difference.
      // A real counting bug (refreshes counted, types swapped) gives the wrong difference every
      // time, so it still fails after the retries; a write by someone else only disturbs one try.
      const seen: string[] = [];
      for (let attempt = 0; attempt < 5; attempt++) {
        const before = await countPlanB();
        await insertPlanBEvents();
        const after = await countPlanB();
        const requested = after.requested - before.requested;
        const accepted = after.accepted - before.accepted;
        if (requested === 2 && accepted === 1) return;
        seen.push(`requested +${requested}, accepted +${accepted}`);
      }
      expect.fail(`expected requested +2, accepted +1; got ${seen.join("; ")}`);
    });

    it("counts the applied migrations: the same number as the committed journal", async () => {
      const journal = JSON.parse(
        readFileSync(
          path.resolve(
            import.meta.dirname,
            "../../../drizzle/meta/_journal.json",
          ),
          "utf8",
        ),
      ) as { entries: { when: number }[] };
      const migrations = await countMigrations();
      expect(migrations.applied).toBe(journal.entries.length);
      expect(migrations.latestMillis).toBe(
        Math.max(...journal.entries.map((e) => e.when)),
      );
    });
  },
);
