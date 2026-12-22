import postgres from "postgres";
import { resolveDatabaseUrl } from "./support/databaseUrl";
import { E2E_PLACE_ID, isLocalDatabaseUrl } from "./support/localDatabase";

// After the whole run: delete the trips the tests created (their activities go with them, by
// cascade). Only against the local database; the setup step has already refused anything else.
export default async function globalTeardown() {
  const url = resolveDatabaseUrl();
  if (!isLocalDatabaseUrl(url)) {
    console.warn(
      "e2e cleanup skipped: DATABASE_URL is not a local database. Test trips (destination place id 'e2e-test') stay.",
    );
    return;
  }
  const sql = postgres(url as string);
  try {
    const rows = await sql`
      delete from trips where destination_place_id = ${E2E_PLACE_ID} returning id`;
    console.log(`e2e cleanup: deleted ${rows.length} test trip(s)`);
  } finally {
    await sql.end();
  }
}
