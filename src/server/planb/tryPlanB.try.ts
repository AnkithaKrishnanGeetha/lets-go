import "server-only";
import { it } from "vitest";
import { makeSituation } from "../../../test/fixtures/situation";
import { createFakeProviders } from "./fakeProviders";
import { getPlanB } from "./getPlanB";

// Manual check (npm run try:planb): prints Plan B results from FAKE data, with the rule-based picker's hint.
const scenarios = [
  { label: "Rain at 11:30", type: "rain", time: "11:30" },
  { label: "Tired at 11:30", type: "tired", time: "11:30" },
  { label: "Bored at 11:30", type: "bored", time: "11:30" },
  { label: "Rain at 21:30", type: "rain", time: "21:30" },
] as const;

it("prints Plan B options for rain, tired, bored and 21:30", async () => {
  const providers = createFakeProviders();
  for (const { label, type, time } of scenarios) {
    const started = Date.now();
    const options = await getPlanB(
      makeSituation({
        disruption: { type },
        now: { day: "2026-06-14", time },
      }),
      providers,
    );
    console.log(
      `\n=== ${label} with children: ${options.length} option(s) in ${Date.now() - started} ms ===`,
    );
    for (const option of options) {
      console.log(
        `- ${option.name}: ${option.suitableFor} (before ${option.beforeTime}), checks: ${JSON.stringify(option.checks)}`,
      );
    }
  }
});
