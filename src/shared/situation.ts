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

export const situationSchema = z.object({
  group: groupSchema,
  transport: transportSchema,
  disruption: z
    .object({
      type: disruptionTypeSchema,
      text: z.string().trim().min(1).max(300).optional(),
    })
    .refine(
      (disruption) => disruption.type !== "free_text" || disruption.text,
      {
        path: ["text"],
        error: "Choose a reason or describe what happened",
      },
    ),
  now: z.object({ day: isoDateSchema, time: localTimeSchema }),
  location: latLngSchema,
  affectedActivity: activitySchema.optional(),
  dayActivities: z.array(activitySchema).default([]),
  // A list, empty in the MVP. Items reuse the Activity shape.
  fixedCommitments: z.array(activitySchema).default([]),
  excludedOptionIds: z.array(z.string().min(1)).default([]),
});
export type Situation = z.infer<typeof situationSchema>;
