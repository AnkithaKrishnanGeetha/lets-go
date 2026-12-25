import { z } from "zod";

/** Number of UTC days in the activity graph (REQ-5.2). */
export const ACTIVITY_DAYS = 14;

const count = z.number().int().min(0);

/** One UTC day of the activity graph: trips saved and Plan B requests that day. */
export const activityDaySchema = z.strictObject({
  day: z.iso.date(),
  tripsSaved: count,
  planBRequests: count,
});
export type ActivityDay = z.infer<typeof activityDaySchema>;

/**
 * The body of GET /api/v1/admin/system (REQ-5.2). Counts only: never trip content, names or tokens.
 * When the database fails, every figure that comes from it is null; the rate limits come from the
 * server's settings and are always there.
 */
export const systemStatusSchema = z.strictObject({
  database: z.strictObject({
    status: z.enum(["ok", "failed"]),
    answerMs: count.nullable(),
  }),
  migrations: z
    .strictObject({ applied: count, latestAt: z.iso.datetime().nullable() })
    .nullable(),
  trips: z.strictObject({ stored: count, dueForDeletion7d: count }).nullable(),
  activity: z.array(activityDaySchema).length(ACTIVITY_DAYS).nullable(),
  planB: z.strictObject({ requested: count, accepted: count }).nullable(),
  rateLimits: z.strictObject({
    planBPer10Min: count,
    placesPerMinute: count,
  }),
});
export type SystemStatus = z.infer<typeof systemStatusSchema>;
