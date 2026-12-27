import { createHash, randomUUID } from "node:crypto";
import postgres from "postgres";
import { resolveDatabaseUrl } from "./databaseUrl";
import { isLocalDatabaseUrl } from "./localDatabase";

// Test data for the Plan B accept flow (task 11e). The browser tests mock the Plan B REQUEST
// (no Google call), but the ACCEPT runs for real against the local database. The real accept route
// reads the option from what was saved for the request, so the tests save a request and its
// options in the database first, exactly as the request route would have done.

function connect() {
  const url = resolveDatabaseUrl();
  if (!isLocalDatabaseUrl(url)) {
    throw new Error("Plan B test data is only written to the local database.");
  }
  return postgres(url as string);
}

async function withSql<T>(run: (sql: postgres.Sql) => Promise<T>): Promise<T> {
  const sql = connect();
  try {
    return await run(sql);
  } finally {
    await sql.end();
  }
}

export type SeededOption = {
  id: string;
  placeId: string;
  name: string;
  category: string;
  location: { lat: number; lng: number };
  travelMinutes: number;
  openingHoursToday: { opensAt: string; closesAt: string };
  weather: { temperatureC: number; precipitationProbability: number };
  suitableFor: string;
  beforeTime: string;
  checks: {
    open: "passed";
    reachable: "passed";
    groupFit: "passed";
    timeWindow: "passed";
  };
};

export type SeededRequest = {
  requestId: string;
  /** What the real server answers: the activity the options replace (with its id), or null. */
  affectedActivity: Record<string, unknown> | null;
  options: SeededOption[];
  refreshCount: number;
};

function makeOption(name: string): SeededOption {
  return {
    id: randomUUID(),
    placeId: `e2e-place-${name}`,
    name,
    category: "museum",
    location: { lat: 49.4, lng: 8.69 },
    travelMinutes: 12,
    openingHoursToday: { opensAt: "00:00", closesAt: "23:59" },
    weather: { temperatureC: 18, precipitationProbability: 20 },
    suitableFor: "Indoor · 12 min away",
    beforeTime: "22:00",
    checks: {
      open: "passed",
      reachable: "passed",
      groupFit: "passed",
      timeWindow: "passed",
    },
  };
}

/**
 * Saves a Plan B request with options for the trip behind `ownerToken`, plus the anonymous
 * "requested" event the real route writes. `affectedName` names an activity of the trip that the
 * request replaces; `refreshOf` makes it a "Show other options" request of an earlier one.
 */
export async function seedPlanBRequest(
  ownerToken: string,
  names: string[],
  opts: {
    affectedName?: string;
    refreshOf?: string;
    refreshCount?: number;
  } = {},
): Promise<SeededRequest> {
  const options = names.map(makeOption);
  const requestId = randomUUID();
  const refreshCount = opts.refreshCount ?? (opts.refreshOf ? 1 : 0);
  const hash = createHash("sha256").update(ownerToken).digest("hex");
  let affected: object | null = null;
  await withSql(async (sql) => {
    const [trip] = await sql`
      select id, anonymous_trip_id from trips where owner_token_hash = ${hash}`;
    if (!trip) throw new Error("Test trip not found");
    let affectedId: string | null = null;
    if (opts.affectedName) {
      const [row] = await sql`
        select id, day::text as day, time, name,
               type::text as type, is_plan_b,
               place_name, place_id, place_lat, place_lng
        from activities
        where trip_id = ${trip.id} and name = ${opts.affectedName}`;
      affectedId = row.id;
      affected = {
        id: row.id,
        day: row.day,
        ...(row.time && { time: row.time }),
        name: row.name,
        // The place too, exactly as the real server answers (the confirmation compares it).
        ...(row.place_id && {
          place: {
            name: row.place_name,
            placeId: row.place_id,
            location: { lat: row.place_lat, lng: row.place_lng },
          },
        }),
        type: row.type,
        isPlanB: row.is_plan_b,
      };
    }
    await sql`
      insert into plan_b_requests
        (id, trip_id, refresh_of_request_id, refresh_count, disruption_type,
         affected_activity, affected_activity_id)
      values
        (${requestId}, ${trip.id}, ${opts.refreshOf ?? null}, ${refreshCount}, 'rain',
         ${affected ? sql.json(affected as never) : null}, ${affectedId})`;
    for (const [position, option] of options.entries()) {
      await sql`
        insert into options (id, request_id, place_id, category, position, option)
        values (${option.id}, ${requestId}, ${option.placeId}, ${option.category},
                ${position}, ${sql.json(option as never)})`;
    }
    await sql`
      insert into events (type, anonymous_trip_id, request_id, option_ids)
      values (${opts.refreshOf ? "plan_b_refreshed" : "plan_b_requested"}::event_type,
              ${trip.anonymous_trip_id}, ${requestId},
              ${options.map((option) => option.id)}::uuid[])`;
  });
  return {
    requestId,
    affectedActivity: affected as Record<string, unknown> | null,
    options,
    refreshCount,
  };
}

export type EventRow = Record<string, unknown> & { type: string };

/** The anonymous events of a test trip, oldest first (all columns, to check what they hold). */
export async function eventsOfTrip(ownerToken: string): Promise<EventRow[]> {
  const hash = createHash("sha256").update(ownerToken).digest("hex");
  return withSql(async (sql) => {
    const rows = await sql`
      select e.* from events e
      join trips t on t.anonymous_trip_id = e.anonymous_trip_id
      where t.owner_token_hash = ${hash}
      order by e.created_at, e.id`;
    return rows.map((row) => ({ ...row })) as EventRow[];
  });
}

/**
 * Deletes a test trip the way a "delete trip" would (its requests and activities go with it).
 * Its anonymous events are deleted first: they outlive a real deletion (decision O1), but the
 * cleanup after the run finds events only through trips that still exist.
 */
export async function deleteTripOf(ownerToken: string): Promise<void> {
  const hash = createHash("sha256").update(ownerToken).digest("hex");
  await withSql(async (sql) => {
    await sql`
      delete from events where anonymous_trip_id in
        (select anonymous_trip_id from trips where owner_token_hash = ${hash})`;
    await sql`delete from trips where owner_token_hash = ${hash}`;
  });
}

/** The activities of a test trip as the database holds them. */
export async function activitiesOfTrip(
  ownerToken: string,
): Promise<
  Array<{ name: string; day: string; time: string | null; is_plan_b: boolean }>
> {
  const hash = createHash("sha256").update(ownerToken).digest("hex");
  return withSql(async (sql) => {
    const rows = await sql`
      select a.name, a.day, a.time, a.is_plan_b from activities a
      join trips t on t.id = a.trip_id
      where t.owner_token_hash = ${hash}
      order by a.name`;
    return rows.map((row) => ({ ...row })) as never;
  });
}
