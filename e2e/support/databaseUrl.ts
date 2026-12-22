import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { parseEnv } from "node:util";

// The project root (this file is in e2e/support/), not the folder the command was started in.
const PROJECT_ROOT = path.resolve(__dirname, "..", "..");

// The env files `next dev` reads, strongest first (a real environment variable beats all of them).
const NEXT_DEV_ENV_FILES = [
  ".env.development.local",
  ".env.local",
  ".env.development",
  ".env",
];

/**
 * The DATABASE_URL the dev server will use, found the way Next.js finds it. The setup check and
 * the cleanup both use this, so they look at the same database the app writes to.
 */
export function resolveDatabaseUrl(
  folder: string = PROJECT_ROOT,
  env: Record<string, string | undefined> = process.env,
): string | undefined {
  // Like Next: the first place that defines the variable wins, even with an empty value (the
  // app then fails to connect, and the guard refuses an empty value).
  if (env.DATABASE_URL !== undefined) return env.DATABASE_URL;
  for (const name of NEXT_DEV_ENV_FILES) {
    const file = path.join(folder, name);
    if (!existsSync(file)) continue;
    const values = parseEnv(readFileSync(file, "utf8"));
    if ("DATABASE_URL" in values) return values.DATABASE_URL;
  }
  return undefined;
}
