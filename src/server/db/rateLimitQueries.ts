import "server-only";
import { lt, sql } from "drizzle-orm";
import { getDb } from "./client";
import { rateLimits } from "./schema";

/**
 * Counts one request in the given window, in ONE atomic statement: insert the row, or add 1 to
 * it only while the count is still below the limit. Returns true when the request is allowed.
 * A refused request changes nothing (the counter stops at the limit).
 */
export async function countRequest(
  keyHash: string,
  windowStart: Date,
  limit: number,
): Promise<boolean> {
  const rows = await getDb()
    .insert(rateLimits)
    .values({ keyHash, windowStart, count: 1 })
    .onConflictDoUpdate({
      target: [rateLimits.keyHash, rateLimits.windowStart],
      set: { count: sql`${rateLimits.count} + 1` },
      setWhere: sql`${rateLimits.count} < ${limit}`,
    })
    .returning({ count: rateLimits.count });
  return rows.length > 0;
}

/** Deletes counters of windows that ended before `olderThan`. */
export async function deleteOldCounters(olderThan: Date): Promise<void> {
  await getDb().delete(rateLimits).where(lt(rateLimits.windowStart, olderThan));
}
