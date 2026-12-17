import "server-only";
import { it } from "vitest";
import { makeSituation } from "../../../test/fixtures/situation";
import { createFakeProviders } from "./fakeProviders";
import { getPlanB } from "./getPlanB";

// Manual check (npm run try:planb): prints Plan B results from FAKE data.
// The pick is a stand-in (shortest travel time), so a park can appear for rain.
// Preferred categories per disruption come with the rule-based picker (task 6).
it("prints Plan B options for daytime rain and for 21:30", async () => {
  const providers = createFakeProviders();
  for (const time of ["11:30", "21:30"]) {
    const options = await getPlanB(
      makeSituation({ now: { day: "2026-06-14", time } }),
      providers,
    );
    console.log(
      `\n=== Rain with children at ${time}: ${options.length} option(s) ===`,
    );
    for (const option of options) {
      console.log(
        `- ${option.name} (${option.category}), ${option.travelMinutes} min, before ${option.beforeTime}, checks: ${JSON.stringify(option.checks)}`,
      );
    }
  }
});
