import { z } from "zod";

/**
 * The body of GET /api/v1/health (REQ-5.1): 200 when everything answers, 503 otherwise.
 * Only these two fields, never error details, trip data or tokens.
 */
export const healthResponseSchema = z.strictObject({
  status: z.enum(["ok", "unavailable"]),
  database: z.enum(["ok", "failed"]),
});
export type HealthResponse = z.infer<typeof healthResponseSchema>;
