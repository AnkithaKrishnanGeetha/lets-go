import { z } from "zod";
import { localTimeSchema } from "./common";

/** What the weather looks like, in our own words. The screen maps each one to an icon. */
export const weatherConditionSchema = z.enum([
  "clear",
  "partly_cloudy",
  "cloudy",
  "fog",
  "drizzle",
  "rain",
  "snow",
  "thunderstorm",
]);
export type WeatherCondition = z.infer<typeof weatherConditionSchema>;

/** One hour of the forecast (REQ-3.2): local time "HH:00", temperature, rain chance, condition. */
export const hourlyWeatherSchema = z.strictObject({
  hour: localTimeSchema.regex(/:00$/, { error: "Use a full hour like 09:00" }),
  temperatureC: z.number().min(-90).max(60),
  precipitationProbability: z.number().min(0).max(100),
  condition: weatherConditionSchema,
});
export type HourlyWeather = z.infer<typeof hourlyWeatherSchema>;
