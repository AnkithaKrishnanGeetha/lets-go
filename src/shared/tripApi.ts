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
