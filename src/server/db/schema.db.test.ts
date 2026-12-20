import { randomUUID } from "node:crypto";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

// Database test: runs against the LOCAL Supabase database only.
// Skipped when DATABASE_URL is not set (for example on GitHub) or its host is not this machine,
// so it can never write to the cloud database.
function isLocalDatabase(url: string): boolean {
  try {
    const parsed = new URL(url);
    // The postgres driver lets a query string override the host (?host=...),
    // so a local-looking URL with any query string is not trusted.
    if (parsed.search !== "") return false;
    return parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost";
  } catch {
    return false;
  }
}
const url = process.env.DATABASE_URL ?? "";

// Postgres error details the tests check (code 23505 = unique violation).
// Unique per run, so cleanup can only ever remove this run's own trips.
const CHECK_TEST_NAME = `check-test-${randomUUID()}`;

type PostgresError = { code?: string; constraint_name?: string };

describe("isLocalDatabase", () => {
  it("accepts the local Supabase URL", () => {
    expect(
      isLocalDatabase(
        "postgresql://postgres:postgres@127.0.0.1:54322/postgres",
      ),
    ).toBe(true);
    expect(isLocalDatabase("postgresql://u:p@localhost:5432/db")).toBe(true);
  });

  it("rejects a cloud host, even if the password or query mentions localhost", () => {
    expect(
      isLocalDatabase("postgresql://u:p@db.example.com:5432/postgres"),
    ).toBe(false);
    expect(
      isLocalDatabase("postgresql://u:p%40localhost%2F@db.example.com:5432/db"),
    ).toBe(false);
    expect(
      isLocalDatabase("postgresql://u:p@db.example.com:5432/db?x=@localhost/"),
    ).toBe(false);
  });

  it("rejects a local-looking URL whose query string can override the host", () => {
    expect(
      isLocalDatabase("postgresql://u:p@localhost:5432/db?host=db.example.com"),
    ).toBe(false);
    expect(
      isLocalDatabase("postgresql://u:p@127.0.0.1:5432/db?port=6543"),
    ).toBe(false);
  });

  it("rejects an empty or invalid URL", () => {
    expect(isLocalDatabase("")).toBe(false);
    expect(isLocalDatabase("not a url")).toBe(false);
  });
});

describe.skipIf(!isLocalDatabase(url))(
  "database schema (local Supabase)",
  () => {
    let sql: postgres.Sql;
    const createdTripIds: string[] = [];

    // Random hashes, so leftovers from an interrupted run can never collide.
    async function insertTrip(
      ownerHash = randomUUID(),
      shareHash = randomUUID(),
    ) {
      const [row] = await sql<{ id: string }[]>`
      insert into trips
        (owner_token_hash, share_token_hash, destination_name, destination_place_id,
         destination_lat, destination_lng, start_date, end_date, adults,
         transport, delete_after)
      values
        (${ownerHash}, ${shareHash}, 'Test town', 'place-1', 48.1, 11.5,
         '2030-01-01', '2030-01-03', 2, 'car', '2030-04-03')
      returning id`;
      createdTripIds.push(row.id);
      return row.id;
    }

    async function columnsOf(table: string) {
      const rows = await sql<{ column_name: string; is_nullable: string }[]>`
      select column_name, is_nullable from information_schema.columns
      where table_schema = 'public' and table_name = ${table}`;
      return Object.fromEntries(
        rows.map((r) => [r.column_name, r.is_nullable === "YES"]),
      );
    }

    beforeAll(() => {
      sql = postgres(url);
    });

    afterAll(async () => {
      // Trips made by the check-constraint tests are not tracked by id; remove them by name.
      await sql`delete from trips where destination_name = ${CHECK_TEST_NAME}`;
      if (createdTripIds.length > 0) {
        await sql`delete from trips where id in ${sql(createdTripIds)}`;
      }
      await sql.end();
    });

    // Column name -> is it optional (nullable)?
    it("trips has exactly the agreed columns, with the agreed optional ones", async () => {
      expect(await columnsOf("trips")).toEqual({
        id: false,
        owner_token_hash: false,
        share_token_hash: false,
        destination_name: false,
        destination_place_id: false,
        destination_lat: false,
        destination_lng: false,
        start_date: false,
        end_date: false,
        adults: false,
        children_ages: false,
        transport: false,
        accommodation_name: true,
        accommodation_place_id: true,
        accommodation_lat: true,
        accommodation_lng: true,
        auto_delete_after_trip: false,
        delete_after: false,
        created_at: false,
      });
    });

    it("activities has exactly the agreed columns, with the agreed optional ones", async () => {
      expect(await columnsOf("activities")).toEqual({
        id: false,
        trip_id: false,
        day: false,
        time: true,
        name: false,
        place_name: true,
        place_id: true,
        place_lat: true,
        place_lng: true,
        type: false,
        is_plan_b: false,
      });
    });

    it("has row-level security switched on for both tables", async () => {
      const rows = await sql<{ relname: string; relrowsecurity: boolean }[]>`
      select c.relname, c.relrowsecurity from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relname in ('trips', 'activities')
        and c.relkind = 'r'`;
      expect(rows).toHaveLength(2);
      expect(rows.every((r) => r.relrowsecurity)).toBe(true);
    });

    it("has no row-level security policies (nothing is allowed through Supabase's public API)", async () => {
      const rows = await sql`
      select 1 from pg_policies
      where schemaname = 'public' and tablename in ('trips', 'activities')`;
      expect(rows).toHaveLength(0);
    });

    it("deletes a trip's activities when the trip is deleted", async () => {
      const tripId = await insertTrip();
      await sql`insert into activities (trip_id, day, name)
              values (${tripId}, '2030-01-02', 'Museum')`;

      await sql`delete from trips where id = ${tripId}`;

      const left =
        await sql`select 1 from activities where trip_id = ${tripId}`;
      expect(left).toHaveLength(0);
    });

    // Each test inserts a row that breaks one rule and expects Postgres to refuse it.
    describe("check constraints", () => {
      async function violated(statement: Promise<unknown>) {
        const error = (await statement.catch(
          (e: unknown) => e,
        )) as PostgresError;
        expect(error.code).toBe("23514"); // check violation
        return error.constraint_name;
      }

      function tripWith(extra: {
        adults?: number;
        end?: string;
        accommodation?: string;
      }) {
        const adults = extra.adults ?? 2;
        const end = extra.end ?? "2030-01-03";
        const accommodation = extra.accommodation ?? "null, null, null, null";
        return sql.unsafe(
          `insert into trips
            (owner_token_hash, share_token_hash, destination_name, destination_place_id,
             destination_lat, destination_lng, start_date, end_date, adults, transport,
             delete_after, accommodation_name, accommodation_place_id,
             accommodation_lat, accommodation_lng)
           values ('${randomUUID()}', '${randomUUID()}', '${CHECK_TEST_NAME}', 'p', 1, 1,
             '2030-01-01', '${end}', ${adults}, 'car', '2030-04-03', ${accommodation})`,
        );
      }

      it("rejects a trip with no adults", async () => {
        expect(await violated(tripWith({ adults: 0 }))).toBe(
          "trips_adults_min",
        );
      });

      it("rejects a trip that ends before it starts, but accepts a one-day trip", async () => {
        expect(await violated(tripWith({ end: "2029-12-31" }))).toBe(
          "trips_end_not_before_start",
        );
        await tripWith({ end: "2030-01-01" }); // does not throw
      });

      it("rejects a half-filled accommodation, accepts all four or none", async () => {
        expect(
          await violated(
            tripWith({ accommodation: "'Hotel', null, null, null" }),
          ),
        ).toBe("trips_accommodation_all_or_none");
        expect(
          await violated(tripWith({ accommodation: "null, 'p2', 1, 1" })),
        ).toBe("trips_accommodation_all_or_none");
        await tripWith({ accommodation: "'Hotel', 'p2', 1, 1" });
      });

      it("rejects an activity with a half-filled place, accepts all four or none", async () => {
        const tripId = await insertTrip();
        expect(
          await violated(
            sql`insert into activities (trip_id, day, name, place_name)
                values (${tripId}, '2030-01-02', 'Museum', 'Louvre')`,
          ),
        ).toBe("activities_place_all_or_none");
        await sql`insert into activities (trip_id, day, name, place_name, place_id, place_lat, place_lng)
                  values (${tripId}, '2030-01-02', 'Museum', 'Louvre', 'p', 1, 1)`;
      });
    });

    it("rejects a second trip with the same owner token hash", async () => {
      const ownerHash = randomUUID();
      await insertTrip(ownerHash);

      const error = (await insertTrip(ownerHash).catch(
        (e: unknown) => e,
      )) as PostgresError;

      expect(error.code).toBe("23505");
      expect(error.constraint_name).toBe("trips_owner_token_hash_unique");
    });

    it("rejects a second trip with the same share token hash", async () => {
      const shareHash = randomUUID();
      await insertTrip(undefined, shareHash);

      const error = (await insertTrip(undefined, shareHash).catch(
        (e: unknown) => e,
      )) as PostgresError;

      expect(error.code).toBe("23505");
      expect(error.constraint_name).toBe("trips_share_token_hash_unique");
    });
  },
);
