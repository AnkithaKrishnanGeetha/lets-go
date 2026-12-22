import { describe, expect, it } from "vitest";
import {
  getWeatherRequestSchema,
  getWeatherResponseSchema,
} from "./weatherApi";

const hour = {
  hour: "09:00",
  temperatureC: 18,
  precipitationProbability: 60,
  condition: "rain",
};

describe("getWeatherRequestSchema", () => {
  it("accepts a real date", () => {
    expect(
      getWeatherRequestSchema.safeParse({ date: "2030-06-14" }).success,
    ).toBe(true);
  });

  it.each([
    ["no date", {}],
    ["an impossible date", { date: "2030-02-30" }],
    ["a wrong format", { date: "14.06.2030" }],
    ["an extra field", { date: "2030-06-14", x: 1 }],
  ])("rejects %s", (_name, input) => {
    expect(getWeatherRequestSchema.safeParse(input).success).toBe(false);
  });
});

describe("getWeatherResponseSchema", () => {
  it("accepts an available forecast with a flagged activity", () => {
    const parsed = getWeatherResponseSchema.safeParse({
      status: "available",
      hourly: [hour],
      rainLikely: [{ name: "Zoo", time: "09:30" }],
    });
    expect(parsed.success).toBe(true);
  });

  it.each(["too_far", "past", "unavailable"])(
    "accepts %s with empty lists",
    (status) => {
      expect(
        getWeatherResponseSchema.safeParse({
          status,
          hourly: [],
          rainLikely: [],
        }).success,
      ).toBe(true);
    },
  );

  it.each(["too_far", "past", "unavailable"])(
    "rejects hours with status %s",
    (status) => {
      expect(
        getWeatherResponseSchema.safeParse({
          status,
          hourly: [hour],
          rainLikely: [],
        }).success,
      ).toBe(false);
    },
  );

  it("rejects an unknown status and extra fields", () => {
    expect(
      getWeatherResponseSchema.safeParse({
        status: "maybe",
        hourly: [],
        rainLikely: [],
      }).success,
    ).toBe(false);
    expect(
      getWeatherResponseSchema.safeParse({
        status: "past",
        hourly: [],
        rainLikely: [],
        token: "x",
      }).success,
    ).toBe(false);
  });
});
