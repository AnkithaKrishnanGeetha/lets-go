import { z } from "zod";
import { destinationSchema } from "./trip";

// Shortest and longest search text. Short texts match too much and cost a Google call for nothing.
export const DESTINATION_QUERY_MIN = 3;
export const DESTINATION_QUERY_MAX = 80;
// Same limit as the provider's page size.
export const DESTINATION_RESULTS_MAX = 5;

/** GET /api/v1/places/search?q=: the text typed in the destination (or activity place) field. */
export const searchPlacesRequestSchema = z.strictObject({
  q: z
    .string()
    .trim()
    .min(DESTINATION_QUERY_MIN, {
      error: `Type at least ${DESTINATION_QUERY_MIN} characters`,
    })
    .max(DESTINATION_QUERY_MAX, {
      error: `Search text can be up to ${DESTINATION_QUERY_MAX} characters`,
    }),
});
export type SearchPlacesRequest = z.infer<typeof searchPlacesRequestSchema>;

/** GET /api/v1/places/search: up to 5 places, in the shape the trip stores. */
export const searchPlacesResponseSchema = z.strictObject({
  places: z.array(destinationSchema).max(DESTINATION_RESULTS_MAX),
});
export type SearchPlacesResponse = z.infer<typeof searchPlacesResponseSchema>;
