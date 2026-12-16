import { z } from "zod";
import { latLngSchema, localTimeSchema } from "./common";

/** Result of one code check. "unknown" is used when the data is missing (e.g. opening hours). */
export const checkResultSchema = z.enum(["passed", "failed", "unknown"]);
export type CheckResult = z.infer<typeof checkResultSchema>;

export const optionSchema = z.object({
  id: z.string().min(1),
  placeId: z.string().min(1),
  name: z.string().min(1),
  category: z.string().min(1),
  location: latLngSchema,
  travelMinutes: z.number().min(0),
  // null = opening hours unknown (REQ-2.4 shows a warning instead of the Open badge)
  openingHoursToday: z
    .object({ opensAt: localTimeSchema, closesAt: localTimeSchema })
    .nullable(),
  // null = "Weather unavailable"
  weather: z
    .object({
      temperatureC: z.number(),
      precipitationProbability: z.number().min(0).max(100),
    })
    .nullable(),
  suitableFor: z.string().min(1),
  // Deadline for the "Before [time]" badge: the next planned activity, or 22:00.
  beforeTime: localTimeSchema,
  checks: z.strictObject({
    open: checkResultSchema,
    reachable: checkResultSchema,
    groupFit: checkResultSchema,
    timeWindow: checkResultSchema,
  }),
});
export type Option = z.infer<typeof optionSchema>;
