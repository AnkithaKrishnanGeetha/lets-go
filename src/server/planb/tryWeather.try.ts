import "server-only";
import { it, vi } from "vitest";
import { getWeatherNow, getHourlyWeather } from "@/server/providers/weather";

// Manual check (npm run try:weather): tomorrow's REAL hourly weather for Heidelberg from Open-Meteo.
// Free, no key. Compare the numbers with a weather app. The second part switches the network off
// to show that Plan B gets "Weather unavailable" (null) instead of an error.
const heidelberg = { lat: 49.4093, lng: 8.6942 };

function tomorrowInHeidelberg(): string {
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" }).format(
    tomorrow,
  ); // en-CA gives YYYY-MM-DD
}

it("prints tomorrow's hourly weather for Heidelberg, then 'Weather unavailable' without a connection", async () => {
  const day = tomorrowInHeidelberg();
  const hours = await getHourlyWeather(heidelberg, day);
  console.log(`\nHourly weather for Heidelberg on ${day}:`);
  for (const h of hours) {
    console.log(
      `${h.hour}  ${String(h.temperatureC).padStart(5)} °C  rain ${String(h.precipitationProbability).padStart(3)} %  ${h.condition}`,
    );
  }
  console.log(
    "Plan B at 11:30:",
    await getWeatherNow(heidelberg, day, "11:30"),
  );

  // Broken connection: every fetch fails; use a place that is not cached.
  vi.stubGlobal("fetch", () => Promise.reject(new TypeError("fetch failed")));
  const offline = await getWeatherNow({ lat: 48.14, lng: 11.58 }, day, "11:30");
  console.log(
    "Without a connection:",
    offline === null ? "Weather unavailable" : offline,
  );
  vi.unstubAllGlobals();
});
