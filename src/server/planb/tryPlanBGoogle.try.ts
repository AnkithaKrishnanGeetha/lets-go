import "server-only";
import { existsSync } from "node:fs";
import { it } from "vitest";
import { makeSituation } from "../../../test/fixtures/situation";
import { getPlanB } from "./getPlanB";
import { createGoogleProviders } from "./googlePlanBProviders";

// Manual check (npm run try:planb:google): a REAL Plan B for Heidelberg with the Google key from .env.local.
// Vitest does not load .env.local by itself, so this script does it (Node's built-in loader, no package).
// LOG_LEVEL=debug (set below if empty) prints enter/exit lines, so you can see every file the request passes.
function todayInHeidelberg(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" }).format(
    new Date(),
  ); // en-CA gives YYYY-MM-DD
}

it("prints real Plan B options for rain in Heidelberg", async () => {
  if (existsSync(".env.local")) process.loadEnvFile(".env.local");
  process.env.LOG_LEVEL ||= "debug";

  const situation = makeSituation({
    // Today's real date in Heidelberg: Google's current opening hours are date-specific (holidays).
    now: { day: todayInHeidelberg(), time: "11:30" },
    location: { lat: 49.4093, lng: 8.6942 }, // Heidelberg old town
  });
  const options = await getPlanB(situation, createGoogleProviders());
  console.log(
    `\n=== Rain in Heidelberg at 11:30: ${options.length} option(s) ===`,
  );
  for (const option of options) {
    console.log(
      `- ${option.name} (${option.category}), ${option.travelMinutes} min on foot, hours ${JSON.stringify(option.openingHoursToday)}, checks ${JSON.stringify(option.checks)}`,
    );
  }
}, 60_000);
