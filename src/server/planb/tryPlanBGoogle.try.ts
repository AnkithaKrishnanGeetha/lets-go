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

it("prints real Plan B options for rain, tired, bored and sick in Heidelberg", async () => {
  if (existsSync(".env.local")) process.loadEnvFile(".env.local");
  process.env.LOG_LEVEL ||= "debug";

  for (const reason of ["rain", "tired", "bored", "sick"] as const) {
    const started = Date.now();
    const situation = makeSituation({
      disruption: { type: reason },
      // Today's real date in Heidelberg: Google's current opening hours are date-specific (holidays).
      now: { day: todayInHeidelberg(), time: "11:30" },
      location: { lat: 49.4093, lng: 8.6942 }, // Heidelberg old town
    });
    const providers = createGoogleProviders();
    // What was found (before the stand-in pick of the 3 closest): count per category.
    const found = await providers.findCandidates(situation);
    const perCategory: Record<string, number> = {};
    for (const candidate of found) {
      perCategory[candidate.category] =
        (perCategory[candidate.category] ?? 0) + 1;
    }
    console.log(
      `\n=== ${reason} in Heidelberg at 11:30: ${found.length} candidate(s): ${JSON.stringify(perCategory)} ===`,
    );
    const options = await getPlanB(situation, providers);
    console.log(
      `Plan B took ${Date.now() - started} ms (goal: under 60 000 ms)`,
    );
    for (const option of options) {
      console.log(
        `- ${option.name} (${option.category}), hint "${option.suitableFor}", hours ${JSON.stringify(option.openingHoursToday)}, weather ${option.weather ? JSON.stringify(option.weather) : "unavailable"}, checks ${JSON.stringify(option.checks)}`,
      );
    }
  }
}, 60_000);
