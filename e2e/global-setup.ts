import { resolveDatabaseUrl } from "./support/databaseUrl";
import { isLocalDatabaseUrl } from "./support/localDatabase";

// Before any test: the specs save trips through the dev server, so stop the whole run unless
// that server will use the local database. (The cleanup afterwards has the same guard, but it
// would be too late to protect a cloud database from the writes.)
// Playwright has already started the dev server when this runs, which is harmless: nothing writes
// at startup, and the first write comes from a test. Limit: a local tunnel to a remote database
// (localhost:6543 forwarding to the cloud) looks local and cannot be detected.
export default function globalSetup() {
  if (!isLocalDatabaseUrl(resolveDatabaseUrl())) {
    throw new Error(
      "Browser tests refused to run: DATABASE_URL is not the local database (host localhost or 127.0.0.1, no query string). Start it with `supabase start` and use its connection string in .env.local.",
    );
  }
}
