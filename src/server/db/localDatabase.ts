import "server-only";

/**
 * True only when the database URL points to this machine.
 * Database tests use it so they can never write to the cloud database.
 * The postgres driver lets a query string override the host (?host=...),
 * so a local-looking URL with any query string is not trusted.
 */
export function isLocalDatabase(url: string): boolean {
  try {
    const parsed = new URL(url);
    if (parsed.search !== "") return false;
    return parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost";
  } catch {
    return false;
  }
}
