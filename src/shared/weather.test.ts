import { describe, expect, it } from "vitest";
import { hourlyWeatherSchema } from "./weather";

const valid = {
  hour: "09:00",
  temperatureC: 12.5,
  precipitationProbability: 30,
  condition: "rain",
};

describe("hourlyWeatherSchema", () => {
  it("accepts a valid hour", () => {
    expect(hourlyWeatherSchema.safeParse(valid).success).toBe(true);
  });
  it("rejects a rain chance outside 0–100", () => {
    expect(
      hourlyWeatherSchema.safeParse({ ...valid, precipitationProbability: 101 })
        .success,
    ).toBe(false);
    expect(
      hourlyWeatherSchema.safeParse({ ...valid, precipitationProbability: -1 })
        .success,
    ).toBe(false);
  });
  it("rejects a bad hour string and a half hour", () => {
    expect(
      hourlyWeatherSchema.safeParse({ ...valid, hour: "9am" }).success,
    ).toBe(false);
    expect(
      hourlyWeatherSchema.safeParse({ ...valid, hour: "09:30" }).success,
    ).toBe(false);
  });
  it("rejects an unknown condition", () => {
    expect(
      hourlyWeatherSchema.safeParse({ ...valid, condition: "tornado" }).success,
    ).toBe(false);
  });
});
