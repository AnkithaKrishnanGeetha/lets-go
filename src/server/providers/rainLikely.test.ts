import { describe, expect, it } from "vitest";
import type { HourlyWeather } from "@/shared/weather";
import { isRainLikely } from "./rainLikely";

const hour = (h: string, p: number): HourlyWeather => ({
  hour: h,
  temperatureC: 10,
  precipitationProbability: p,
  condition: "rain",
});
const forecast = [hour("10:00", 49), hour("11:00", 50), hour("12:00", 100)];

describe("isRainLikely", () => {
  it("flags an outdoor activity at exactly 50%, not at 49%", () => {
    expect(isRainLikely("outdoor", forecast, "11:00")).toBe(true);
    expect(isRainLikely("outdoor", forecast, "10:00")).toBe(false);
  });
  it("never flags indoor or unknown activities, even at 100%", () => {
    expect(isRainLikely("indoor", forecast, "12:00")).toBe(false);
    expect(isRainLikely("unknown", forecast, "12:00")).toBe(false);
  });
  it("is false with no weather or when the time is not in the forecast", () => {
    expect(isRainLikely("outdoor", null, "11:00")).toBe(false);
    expect(isRainLikely("outdoor", [], "11:00")).toBe(false);
    expect(isRainLikely("outdoor", forecast, "06:30")).toBe(false);
    expect(isRainLikely("outdoor", forecast, "23:00")).toBe(false);
  });
  it("uses the hour an activity starts in (11:45 → 11:00)", () => {
    expect(isRainLikely("outdoor", forecast, "11:45")).toBe(true);
    expect(isRainLikely("outdoor", forecast, "10:59")).toBe(false);
  });
});
