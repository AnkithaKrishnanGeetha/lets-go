import { z } from "zod";

/**
 * The body of every error response from /api/v1.
 * `issues` lists field problems (400). Messages are written for people and never contain
 * the submitted values, tokens, hashes or technical details.
 */
export const apiErrorSchema = z.strictObject({
  error: z.strictObject({
    code: z.enum([
      "invalid_request",
      "not_found",
      "server_error",
      // Plan B (REQ-2.1, 2.5): not a trip day today; no more refreshes.
      "outside_trip_dates",
      "refresh_limit_reached",
      // Too many requests (follow-up F5): the answer has a Retry-After header.
      "rate_limited",
    ]),
    message: z.string().min(1),
    issues: z
      .array(z.strictObject({ path: z.string(), message: z.string().min(1) }))
      .optional(),
  }),
});
export type ApiError = z.infer<typeof apiErrorSchema>;
