import { z } from "zod";
import { isoDateSchema } from "./common";
import { tripSchema } from "./trip";

// What createToken makes: 32 random bytes as base64url, 43 characters.
const tokenSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/);

/** POST /api/v1/trips: the body is a trip. */
export const createTripRequestSchema = tripSchema;
export type CreateTripRequest = z.infer<typeof createTripRequestSchema>;

/** POST /api/v1/trips: the two private tokens, shown once. The frontend builds the links. */
export const createTripResponseSchema = z.strictObject({
  ownerToken: tokenSchema,
  shareToken: tokenSchema,
});
export type CreateTripResponse = z.infer<typeof createTripResponseSchema>;

/**
 * GET /api/v1/trips/{ownerToken}: the trip, its deletion date and the share token
 * (re-created from the owner token, so the Share tab can always show the link;
 * null when it cannot be re-created).
 * Never contains the owner token or any hash.
 */
export const getTripResponseSchema = z.strictObject({
  trip: tripSchema,
  deleteAfter: isoDateSchema,
  // null = the share link is unavailable (the server secret no longer matches the stored hash).
  shareToken: tokenSchema.nullable(),
});
export type GetTripResponse = z.infer<typeof getTripResponseSchema>;

/**
 * PATCH /api/v1/trips/{ownerToken}?today=YYYY-MM-DD (REQ-1.6): the body is the edited trip, the
 * same shape as for create, so the server's field messages carry the same paths as the form's.
 * An activity's `id` may appear only once. The answer is a GetTripResponse: the trip as saved,
 * with every activity's id.
 */
export const updateTripRequestSchema = tripSchema.superRefine((trip, ctx) => {
  const seen = new Set<string>();
  trip.activities.forEach((activity, index) => {
    if (activity.id === undefined) return;
    if (seen.has(activity.id)) {
      ctx.addIssue({
        code: "custom",
        path: ["activities", index, "id"],
        message: "An activity can appear only once",
      });
    }
    seen.add(activity.id);
  });
});
export type UpdateTripRequest = z.infer<typeof updateTripRequestSchema>;

/**
 * PATCH /api/v1/trips/{ownerToken}?today=: the device's date. It decides which days are in the
 * past and so can't be changed (same limit as F20: the device's date, not the destination's).
 */
export const updateTripQuerySchema = z.strictObject({ today: isoDateSchema });
