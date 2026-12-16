import { z } from "zod";

export const transportSchema = z.enum(["walking_public_transport", "car"]);
export type Transport = z.infer<typeof transportSchema>;

export const disruptionTypeSchema = z.enum([
  "rain",
  "tired",
  "bored",
  "sick",
  "traffic",
  "free_text",
]);
export type DisruptionType = z.infer<typeof disruptionTypeSchema>;

export const activityTypeSchema = z.enum(["indoor", "outdoor", "unknown"]);
export type ActivityType = z.infer<typeof activityTypeSchema>;

/** Turns "YYYY-MM-DD" into a day number, or NaN if it is not a real calendar date. */
export function dayNumber(date: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) return NaN;
  const [year, month, day] = [
    Number(match[1]),
    Number(match[2]),
    Number(match[3]),
  ];
  const ms = Date.UTC(year, month - 1, day);
  const check = new Date(ms);
  const isReal =
    check.getUTCFullYear() === year &&
    check.getUTCMonth() === month - 1 &&
    check.getUTCDate() === day;
  return isReal ? ms / 86_400_000 : NaN;
}

/** Calendar date, "YYYY-MM-DD", in the destination's local time zone. */
export const isoDateSchema = z
  .string()
  .refine((value) => !Number.isNaN(dayNumber(value)), {
    error: "Use a real date in the format YYYY-MM-DD",
  });

/** Time of day, "HH:mm" (24 h), in the destination's local time zone. */
export const localTimeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, {
  error: "Use a time in the format HH:mm",
});

export const latLngSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});
export type LatLng = z.infer<typeof latLngSchema>;
