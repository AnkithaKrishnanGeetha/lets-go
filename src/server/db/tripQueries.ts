import "server-only";
import { asc, eq, sql } from "drizzle-orm";
import { getDb } from "./client";
import { activities, trips } from "./schema";

export type NewTripRow = typeof trips.$inferInsert;
export type NewActivityRow = Omit<
  typeof activities.$inferInsert,
  "id" | "tripId"
>;
export type StoredTrip = {
  trip: typeof trips.$inferSelect;
  activities: (typeof activities.$inferSelect)[];
};

/** Saves a trip and its activities in ONE transaction: either everything is saved or nothing. */
export async function insertTripWithActivities(
  tripRow: NewTripRow,
  activityRows: NewActivityRow[],
): Promise<void> {
  await getDb().transaction(async (tx) => {
    const [saved] = await tx
      .insert(trips)
      .values(tripRow)
      .returning({ id: trips.id });
    if (activityRows.length > 0) {
      await tx
        .insert(activities)
        .values(activityRows.map((row) => ({ ...row, tripId: saved.id })));
    }
  });
}

/**
 * Both reads of a trip happen in ONE read-only transaction that takes a single snapshot of
 * the database, so a delete between the two reads cannot leave a trip without its activities.
 * (Read only: no serialization failures, so no retry is needed.)
 */
export const readSnapshotOptions = {
  isolationLevel: "repeatable read",
  accessMode: "read only",
} as const;

/** Finds a trip by the hash of its owner token. Activities come ordered by day, then time (no time last), then name. */
export async function findTripByOwnerTokenHash(
  ownerTokenHash: string,
): Promise<StoredTrip | null> {
  return getDb().transaction(async (tx) => {
    const [trip] = await tx
      .select()
      .from(trips)
      .where(eq(trips.ownerTokenHash, ownerTokenHash))
      .limit(1);
    if (!trip) return null;

    const tripActivities = await tx
      .select()
      .from(activities)
      .where(eq(activities.tripId, trip.id))
      .orderBy(
        asc(activities.day),
        sql`${activities.time} asc nulls last`,
        asc(activities.name),
      );
    return { trip, activities: tripActivities };
  }, readSnapshotOptions);
}
