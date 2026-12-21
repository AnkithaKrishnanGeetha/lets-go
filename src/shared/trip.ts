import { z } from "zod";
import { activitySchema } from "./activity";
import {
  dayNumber,
  isoDateSchema,
  latLngSchema,
  transportSchema,
} from "./common";

// Last end date whose deletion date still exists: 30 Sep 9999 + 3 months = 30 Dec 9999.
// Keep in step with computeDeleteAfter (src/server/trips); a test checks that they agree.
const LAST_END_DATE_DAY_NUMBER = dayNumber("9999-09-30");

export const groupSchema = z
  .object({
    adults: z
      .number()
      .int()
      .min(1, { error: "At least 1 adult is needed" })
      .max(10),
    childrenAges: z.array(z.number().int().min(0).max(17)).default([]),
  })
  .refine((group) => group.adults + group.childrenAges.length <= 10, {
    error: "A group can have up to 10 people",
  });
export type Group = z.infer<typeof groupSchema>;

const chooseDestination = "Please choose a destination from the list";

/** A place picked from the destination search: what the trip stores as its destination. */
export const destinationSchema = z.object(
  {
    name: z
      .string({ error: chooseDestination })
      .min(1, { error: chooseDestination }),
    placeId: z
      .string({ error: chooseDestination })
      .min(1, { error: chooseDestination }),
    location: latLngSchema,
  },
  { error: chooseDestination },
);

export const tripSchema = z
  .object({
    destination: destinationSchema,
    startDate: isoDateSchema,
    endDate: isoDateSchema,
    group: groupSchema,
    transport: transportSchema.default("walking_public_transport"),
    // Optional: where the group stays (F10). A whole place or nothing, never a half-filled one.
    accommodation: z
      .object({
        name: z.string().min(1),
        placeId: z.string().min(1),
        location: latLngSchema,
      })
      .optional(),
    autoDeleteAfterTrip: z.boolean().default(false),
    activities: z.array(activitySchema).default([]),
  })
  .superRefine((trip, ctx) => {
    const start = dayNumber(trip.startDate);
    const end = dayNumber(trip.endDate);
    if (Number.isNaN(start) || Number.isNaN(end)) return;

    if (end < start) {
      ctx.addIssue({
        code: "custom",
        path: ["endDate"],
        message: "End date must be after start date",
      });
      return;
    }
    if (end - start + 1 > 14) {
      ctx.addIssue({
        code: "custom",
        path: ["endDate"],
        message: "Trips can be up to 14 days",
      });
    }
    if (end > LAST_END_DATE_DAY_NUMBER) {
      ctx.addIssue({
        code: "custom",
        path: ["endDate"],
        message: "That end date is too far in the future",
      });
    }
    trip.activities.forEach((activity, index) => {
      const day = dayNumber(activity.day);
      if (day < start || day > end) {
        ctx.addIssue({
          code: "custom",
          path: ["activities", index, "day"],
          message: "Activity day must be within the trip dates",
        });
      }
    });
  });
export type Trip = z.infer<typeof tripSchema>;
