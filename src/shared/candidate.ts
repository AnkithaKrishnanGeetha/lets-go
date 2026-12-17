import { z } from "zod";
import { latLngSchema } from "./common";
import { optionSchema } from "./option";

/** A place from the places provider, before any check. Travel time comes separately (route matrix). */
export const candidateSchema = z.object({
  placeId: z.string().min(1),
  name: z.string().min(1),
  category: z.string().min(1),
  location: latLngSchema,
  // null = opening hours unknown
  openingHoursToday: optionSchema.shape.openingHoursToday,
});
export type Candidate = z.infer<typeof candidateSchema>;
