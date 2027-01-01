// Rules for the test data the browser tests leave in the database.

/** Every trip the browser tests create has this destination place id, so cleanup finds exactly them. */
export const E2E_PLACE_ID = "e2e-test";

/** A second test destination, for specs that change a trip's destination (Edit trip, REQ-1.6). */
export const E2E_OTHER_PLACE_ID = "e2e-test-other";

/** Every destination place id a test trip can have; cleanup deletes the trips with any of them. */
export const E2E_PLACE_IDS = [E2E_PLACE_ID, E2E_OTHER_PLACE_ID];

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

// The whole connection string must have exactly this plain shape:
//   postgres(ql)://[user[:password]@]localhost|127.0.0.1|[::1][:port][/database]
// No "?", "#" or second "@" anywhere. Node's URL parser and the database driver (postgres.js)
// read such strings differently: for "postgres://localhost#@evil.com/db" the first sees the host
// "localhost", the second connects to "evil.com". Only a string both read the same way passes.
const PLAIN_LOCAL_URL =
  /^postgres(?:ql)?:\/\/(?:[^@/?#\s]*@)?(?:localhost|127\.0\.0\.1|\[::1\])(?::\d{1,5})?(?:\/[^?#@\s]*)?$/;

/**
 * True only when the connection string points at this computer. The browser tests write and
 * delete rows, so they must never run against Supabase cloud (or anything that is not the local
 * database).
 */
export function isLocalDatabaseUrl(url: string | undefined): boolean {
  if (!url || !PLAIN_LOCAL_URL.test(url)) return false;
  try {
    return LOCAL_HOSTS.has(new URL(url).hostname);
  } catch {
    return false;
  }
}
