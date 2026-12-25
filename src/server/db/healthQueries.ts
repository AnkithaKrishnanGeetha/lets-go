import "server-only";
import { sql } from "drizzle-orm";
import { getDb } from "./client";

/** Asks the database the simplest question there is. Throws if it cannot answer. */
export async function pingDatabase(): Promise<void> {
  await getDb().execute(sql`select 1`);
}
