import "server-only";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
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

/** A trip's own columns without its id, token hashes and creation time: what an edit may write. */
export type TripEditColumns = Omit<
  NewTripRow,
  "id" | "ownerTokenHash" | "shareTokenHash" | "createdAt" | "anonymousTripId"
>;

/** What an edit writes (REQ-1.6): the trip's columns and the activity changes, by row ID. */
export type TripEditPlan = {
  columns: TripEditColumns;
  update: { id: string; row: NewActivityRow }[];
  insert: NewActivityRow[];
  deleteIds: string[];
};

export type EditResult<R> =
  | { kind: "applied"; saved: StoredTrip }
  | { kind: "refused"; reason: R }
  | null;

export type EditDecision<R> =
  { kind: "apply"; plan: TripEditPlan } | { kind: "refuse"; reason: R };

/**
 * Edits a trip in ONE transaction: locks the trip row (a second save at the same moment waits),
 * reads the trip and its activities, asks `decide` what to write, then writes it. Either all of
 * it is saved or nothing. Because the check runs on the locked, current rows, two saves can't
 * both pass the check against the old trip and then overwrite each other halfway.
 *
 * The plan's type has no token hashes, so they are never written. Every activity statement also checks the trip's id, so
 * a row of another trip can't be changed even if an id from it got into the plan.
 * Returns the saved rows (read in the same transaction), or null when no trip has this hash.
 */
export async function editTripByOwnerTokenHash<R>(
  ownerTokenHash: string,
  decide: (stored: StoredTrip) => EditDecision<R>,
): Promise<EditResult<R>> {
  return getDb().transaction(async (tx) => {
    const [trip] = await tx
      .select()
      .from(trips)
      .where(eq(trips.ownerTokenHash, ownerTokenHash))
      .limit(1)
      // The same lock an accept takes first (commitAccept): edits and accepts of one trip take
      // turns instead of locking activity and session rows in opposite orders (deadlock).
      .for("no key update");
    if (!trip) return null;

    const tripActivities = await activitiesOf(tx, trip.id);
    const decision = decide({ trip, activities: tripActivities });
    if (decision.kind === "refuse") {
      return { kind: "refused" as const, reason: decision.reason };
    }
    const { columns, update, insert, deleteIds } = decision.plan;
    await tx.update(trips).set(columns).where(eq(trips.id, trip.id));

    for (const { id, row } of update) {
      await tx
        .update(activities)
        .set(row)
        .where(and(eq(activities.id, id), eq(activities.tripId, trip.id)));
    }
    if (deleteIds.length > 0) {
      await tx
        .delete(activities)
        .where(
          and(
            eq(activities.tripId, trip.id),
            inArray(activities.id, deleteIds),
          ),
        );
    }
    if (insert.length > 0) {
      await tx
        .insert(activities)
        .values(insert.map((row) => ({ ...row, tripId: trip.id })));
    }
    // The saved state, read in the same transaction: the answer is exactly what was written.
    const [savedTrip] = await tx
      .select()
      .from(trips)
      .where(eq(trips.id, trip.id));
    return {
      kind: "applied" as const,
      saved: { trip: savedTrip, activities: await activitiesOf(tx, trip.id) },
    };
  });
}

type Tx = Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0];

/** A trip's activities, ordered by day, then time (no time last), then name, like the trip read. */
function activitiesOf(tx: Tx, tripId: string) {
  return tx
    .select()
    .from(activities)
    .where(eq(activities.tripId, tripId))
    .orderBy(
      asc(activities.day),
      sql`${activities.time} asc nulls last`,
      asc(activities.name),
    );
}
