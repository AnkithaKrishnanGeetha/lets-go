import { z } from "zod";
import {
  activityTypeSchema,
  isoDateSchema,
  latLngSchema,
  localTimeSchema,
} from "./common";

export const activitySchema = z.object({
  day: isoDateSchema,
  time: localTimeSchema.optional(),
  name: z.string().trim().min(1, { error: "Activity name is required" }),
  // Absent when the place could not be matched ("Location unknown").
  place: z
    .object({
      name: z.string().min(1),
      placeId: z.string().min(1),
      location: latLngSchema,
    })
    .optional(),
  type: activityTypeSchema.default("unknown"),
  isPlanB: z.boolean().default(false),
});
export type Activity = z.infer<typeof activitySchema>;
