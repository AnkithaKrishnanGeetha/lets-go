import { z } from "zod";

/**
 * The body of every error response from /api/v1.
 * `issues` lists field problems (400). Messages are written for people and never contain
 * the submitted values, tokens, hashes or technical details.
 */
export const apiErrorSchema = z.strictObject({
  error: z.strictObject({
    code: z.enum(["invalid_request", "not_found", "server_error"]),
    message: z.string().min(1),
    issues: z
      .array(z.strictObject({ path: z.string(), message: z.string().min(1) }))
      .optional(),
  }),
});
export type ApiError = z.infer<typeof apiErrorSchema>;
