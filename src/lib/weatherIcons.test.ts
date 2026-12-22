import { describe, expect, it } from "vitest";
import { weatherConditionSchema } from "@/shared/weather";
import { WEATHER_ICONS } from "./weatherIcons";

describe("weather icons", () => {
  it("has an icon and a label for every weather condition", () => {
    for (const condition of weatherConditionSchema.options) {
      const entry = WEATHER_ICONS[condition];
      expect(entry.icon).toBeTruthy();
      expect(entry.label.length).toBeGreaterThan(0);
    }
  });
});
