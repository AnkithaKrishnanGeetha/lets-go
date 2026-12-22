import { z } from "zod";
import { activitySchema } from "./activity";
import {
  disruptionTypeSchema,
  isoDateSchema,
  latLngSchema,
  localTimeSchema,
  transportSchema,
} from "./common";
import { groupSchema } from "./trip";

/** The reason (a button, or free text) with the optional text of REQ-2.2. */
export const disruptionSchema = z
  .object({
    type: disruptionTypeSchema,
    text: z.string().trim().max(300).optional(),
  })
  .refine(
    (disruption) => disruption.type !== "free_text" || !!disruption.text,
    {
      path: ["text"],
      error: "Choose a reason or describe what happened",
    },
  );

export const situationSchema = z.object({
  group: groupSchema,
  transport: transportSchema,
  disruption: disruptionSchema,
  now: z.object({ day: isoDateSchema, time: localTimeSchema }),
  location: latLngSchema,
  affectedActivity: activitySchema.optional(),
  dayActivities: z.array(activitySchema).default([]),
  // A list, empty in the MVP. Items reuse the Activity shape.
  fixedCommitments: z.array(activitySchema).default([]),
  // Places already shown in this Plan B session ("Show other options", REQ-2.5). Place IDs, not
  // option IDs: every request makes new option IDs, but the same place keeps its place ID.
  excludedPlaceIds: z.array(z.string().min(1)).default([]),
});
export type Situation = z.infer<typeof situationSchema>;
