import { z } from "zod";
import { isoDateSchema, localTimeSchema } from "./common";
import { hourlyWeatherSchema } from "./weather";

/** GET /api/v1/trips/{token}/weather?date=: the day to show the forecast for. */
export const getWeatherRequestSchema = z.strictObject({
  date: isoDateSchema,
});
export type GetWeatherRequest = z.infer<typeof getWeatherRequestSchema>;

/**
 * What the daily view can show for a date (REQ-3.2):
 * `available` = a forecast, `too_far` = more than 7 days ahead, `past` = before today,
 * `unavailable` = the weather provider failed ("Weather unavailable").
 */
export const weatherStatusSchema = z.enum([
  "available",
  "too_far",
  "past",
  "unavailable",
]);
export type WeatherStatus = z.infer<typeof weatherStatusSchema>;

/** An activity flagged "Rain likely". Activities have no ID, so the screen matches name + time. */
export const rainLikelyActivitySchema = z.strictObject({
  name: z.string().min(1),
  time: localTimeSchema,
});
export type RainLikelyActivity = z.infer<typeof rainLikelyActivitySchema>;

/**
 * GET /api/v1/trips/{token}/weather: the hourly forecast (07:00–22:00) and the activities
 * flagged "Rain likely". Both lists are empty unless the status is `available`.
 */
export const getWeatherResponseSchema = z
  .strictObject({
    status: weatherStatusSchema,
    hourly: z.array(hourlyWeatherSchema).max(16),
    rainLikely: z.array(rainLikelyActivitySchema).max(200),
  })
  .refine(
    (r) =>
      r.status === "available" ||
      (r.hourly.length === 0 && r.rainLikely.length === 0),
    { error: "Only an available forecast has hours or flagged activities" },
  );
export type GetWeatherResponse = z.infer<typeof getWeatherResponseSchema>;
