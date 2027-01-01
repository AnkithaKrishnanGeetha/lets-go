import postgres from "postgres";
import { resolveDatabaseUrl } from "./support/databaseUrl";
import { E2E_PLACE_IDS, isLocalDatabaseUrl } from "./support/localDatabase";

// After the whole run: delete the trips the tests created (their activities go with them, by
// cascade). Only against the local database; the setup step has already refused anything else.
export default async function globalTeardown() {
  const url = resolveDatabaseUrl();
  if (!isLocalDatabaseUrl(url)) {
    console.warn(
      "e2e cleanup skipped: DATABASE_URL is not a local database. Test trips (destination place ids 'e2e-test', 'e2e-test-other') stay.",
    );
    return;
  }
  const sql = postgres(url as string);
  try {
    // The anonymous events have no link to the trip (they outlive it, decision O1), so they go
    // first, found through the test trips' anonymous IDs.
    const events = await sql`
      delete from events where anonymous_trip_id in
        (select anonymous_trip_id from trips where destination_place_id in ${sql(E2E_PLACE_IDS)})
      returning id`;
    console.log(`e2e cleanup: deleted ${events.length} test event(s)`);
    const rows = await sql`
      delete from trips where destination_place_id in ${sql(E2E_PLACE_IDS)} returning id`;
    console.log(`e2e cleanup: deleted ${rows.length} test trip(s)`);
  } finally {
    await sql.end();
  }
}
