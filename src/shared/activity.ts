import { z } from "zod";
import {
  activityTypeSchema,
  isoDateSchema,
  latLngSchema,
  localTimeSchema,
} from "./common";

export const activitySchema = z.object({
  // The stored activity's ID (C4, REQ-1.6). Every activity the server returns has one; an activity
  // added in the form has none yet. Editing sends it back, so the save updates that same row and
  // Plan B requests keep pointing at it. Create ignores it: the database makes its own IDs.
  // Lower-cased: a uuid may arrive in upper case, and an id must match its row exactly (a
  // mismatch would treat the activity as new and give it a new id).
  id: z
    .uuid()
    .transform((id) => id.toLowerCase())
    .optional(),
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
