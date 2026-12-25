import "server-only";
import { and, count, eq, gte, inArray, lte, sql } from "drizzle-orm";
import { getDb } from "./client";
import { events, trips } from "./schema";

/** Counts per UTC day ("YYYY-MM-DD"), only the days that have rows. */
export type DayCount = { day: string; count: number };

/**
 * Trips stored now, and those whose deletion date is on or before `until` ("YYYY-MM-DD"). One query,
 * so both numbers come from the same moment, even while a trip is being saved.
 */
export async function countTrips(
  until: string,
): Promise<{ stored: number; dueForDeletion7d: number }> {
  const [row] = await getDb()
    .select({
      stored: count(),
      dueForDeletion7d:
        sql<number>`count(*) filter (where ${lte(trips.deleteAfter, until)})`.mapWith(
          Number,
        ),
    })
    .from(trips);
  return { stored: row.stored, dueForDeletion7d: row.dueForDeletion7d };
}

/** Trips saved per UTC day since `since` (trips deleted already are not counted). */
export async function tripsSavedPerDay(since: Date): Promise<DayCount[]> {
  const day = sql<string>`to_char(${trips.createdAt} at time zone 'UTC', 'YYYY-MM-DD')`;
  return getDb()
    .select({ day, count: count() })
    .from(trips)
    .where(gte(trips.createdAt, since))
    .groupBy(day);
}

/** Plan B requests per UTC day since `since`, from the anonymous events (they outlive the trip). */
export async function planBRequestsPerDay(since: Date): Promise<DayCount[]> {
  const day = sql<string>`to_char(${events.createdAt} at time zone 'UTC', 'YYYY-MM-DD')`;
  return getDb()
    .select({ day, count: count() })
    .from(events)
    .where(
      and(eq(events.type, "plan_b_requested"), gte(events.createdAt, since)),
    )
    .groupBy(day);
}

/** All-time Plan B requests and accepted options, from the anonymous events. */
export async function countPlanB(): Promise<{
  requested: number;
  accepted: number;
}> {
  const rows = await getDb()
    .select({ type: events.type, n: count() })
    .from(events)
    .where(inArray(events.type, ["plan_b_requested", "plan_b_accepted"]))
    .groupBy(events.type);
  const of = (type: string) => rows.find((r) => r.type === type)?.n ?? 0;
  return { requested: of("plan_b_requested"), accepted: of("plan_b_accepted") };
}

/**
 * Migrations applied, from Drizzle's own ledger table. `created_at` there is the migration's
 * journal time in milliseconds; null when no migration was applied.
 */
export async function countMigrations(): Promise<{
  applied: number;
  latestMillis: number | null;
}> {
  const result = await getDb().execute<{
    applied: number;
    latest: string | number | null;
  }>(
    sql`select count(*)::int as applied, max(created_at) as latest from drizzle.__drizzle_migrations`,
  );
  const row = result[0];
  return {
    applied: Number(row?.applied ?? 0),
    latestMillis: row?.latest == null ? null : Number(row.latest),
  };
}
