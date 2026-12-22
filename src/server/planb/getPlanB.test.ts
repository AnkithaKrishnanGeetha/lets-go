import { describe, expect, it, vi } from "vitest";
import type { Candidate } from "@/shared/candidate";
import { optionSchema } from "@/shared/option";
import { makeActivity, makeSituation } from "../../../test/fixtures/situation";
import { createFakeProviders } from "./fakeProviders";
import { getPlanB } from "./getPlanB";
import type { PlanBProviders } from "./types";

const adultsOnly = { adults: 2, childrenAges: [] };

function candidate(overrides: Partial<Candidate> = {}): Candidate {
  return {
    placeId: "p1",
    name: "Test place",
    category: "museum",
    location: { lat: 49.4, lng: 8.69 },
    openingHoursToday: { opensAt: "09:00", closesAt: "20:00" },
    ...overrides,
  };
}

/** Providers with one or more candidates and fixed travel minutes. */
function providersFor(
  candidates: Candidate[],
  travel: Record<string, number>,
  weather: PlanBProviders["getWeatherNow"] = async () => null,
): PlanBProviders {
  return {
    findCandidates: async () => candidates,
    getTravelMinutes: async () => new Map(Object.entries(travel)),
    getWeatherNow: weather,
  };
}

describe("getPlanB", () => {
  it("returns 2-3 valid options for daytime rain, preferred indoor places first, then shortest travel time", async () => {
    const options = await getPlanB(makeSituation(), createFakeProviders());
    expect(options.length).toBeGreaterThanOrEqual(2);
    expect(options.length).toBeLessThanOrEqual(3);
    for (const option of options) {
      expect(optionSchema.safeParse(option).success).toBe(true);
    }
    // Fake data: cafe (6 min), museum (12 min) and cinema (15 min) are all preferred for rain.
    expect(options.map((o) => o.category)).toEqual([
      "cafe",
      "museum",
      "cinema",
    ]);
    expect(options[1].suitableFor).toBe(
      "Indoor · 12 min away · open until 18:00",
    );
  });

  it("returns fewer options at 21:30", async () => {
    const day = await getPlanB(makeSituation(), createFakeProviders());
    const night = await getPlanB(
      makeSituation({ now: { day: "2026-06-14", time: "21:30" } }),
      createFakeProviders(),
    );
    expect(night.length).toBeLessThan(day.length);
  });

  it("gives every option a unique ID and the deadline as beforeTime", async () => {
    const affected = makeActivity({ name: "Boat tour", time: "14:00" });
    const options = await getPlanB(
      makeSituation({
        affectedActivity: affected,
        dayActivities: [
          affected,
          makeActivity({ name: "Dinner", time: "18:30" }),
        ],
      }),
      createFakeProviders(),
    );
    expect(new Set(options.map((o) => o.id)).size).toBe(options.length);
    for (const option of options) expect(option.beforeTime).toBe("18:30");
  });

  it("never shows the bar to a family with children, but can for adults only", async () => {
    // Only two places exist, so the group check alone decides whether the bar is shown.
    const bar = candidate({ placeId: "bar", category: "bar" });
    const cafe = candidate({ placeId: "cafe", category: "cafe" });
    const family = await getPlanB(
      makeSituation(),
      providersFor([bar, cafe], { bar: 8, cafe: 6 }),
    );
    expect(family.map((o) => o.category)).toEqual(["cafe"]);
    const adults = await getPlanB(
      makeSituation({ group: adultsOnly }),
      providersFor([bar, cafe], { bar: 8, cafe: 6 }),
    );
    expect(adults.map((o) => o.category)).toEqual(["cafe", "bar"]);
  });

  it("shows a place with unknown opening hours with open = unknown", async () => {
    const options = await getPlanB(
      makeSituation(),
      providersFor([candidate({ openingHoursToday: null })], { p1: 10 }),
    );
    expect(options).toHaveLength(1);
    expect(options[0].checks.open).toBe("unknown");
  });

  it("drops a place that closes in under 60 minutes", async () => {
    const options = await getPlanB(
      makeSituation(),
      providersFor(
        [
          candidate({
            openingHoursToday: { opensAt: "09:00", closesAt: "12:15" },
          }),
        ],
        { p1: 5 },
      ),
    );
    expect(options).toEqual([]);
  });

  it("drops a place that is too far for the disruption", async () => {
    const options = await getPlanB(
      makeSituation({ disruption: { type: "tired" } }),
      providersFor([candidate()], { p1: 16 }),
    );
    expect(options).toEqual([]);
  });

  it("drops a place whose arrival is after the next planned activity", async () => {
    const affected = makeActivity({ name: "Boat tour", time: "11:40" });
    const next = makeActivity({ name: "Ice cream", time: "11:45" });
    const situation = makeSituation({
      affectedActivity: affected,
      dayActivities: [affected, next],
    });
    const options = await getPlanB(
      situation,
      providersFor([candidate()], { p1: 20 }), // arrival 11:50, deadline 11:45
    );
    expect(options).toEqual([]);
  });

  it("skips a candidate that has no route", async () => {
    const options = await getPlanB(
      makeSituation(),
      providersFor(
        [candidate(), candidate({ placeId: "p2", name: "No route place" })],
        { p1: 10 },
      ),
    );
    expect(options.map((o) => o.placeId)).toEqual(["p1"]);
  });

  it("returns no options and makes no route call when there are no candidates", async () => {
    const providers = providersFor([], {});
    const getTravelMinutes = vi.spyOn(providers, "getTravelMinutes");
    expect(await getPlanB(makeSituation(), providers)).toEqual([]);
    expect(getTravelMinutes).not.toHaveBeenCalled();
  });

  it("returns no options when it is already after 22:00", async () => {
    const options = await getPlanB(
      makeSituation({ now: { day: "2026-06-14", time: "22:10" } }),
      providersFor([candidate()], { p1: 5 }),
    );
    expect(options).toEqual([]);
  });

  it("never returns an option with a failed check", async () => {
    const options = await getPlanB(makeSituation(), createFakeProviders());
    for (const option of options) {
      expect(Object.values(option.checks)).not.toContain("failed");
    }
  });

  it("asks for travel times once for all candidates, and starts places and weather together", async () => {
    const events: string[] = [];
    const getTravelMinutes = vi.fn(async () => {
      events.push("travel");
      return new Map([["p1", 10]]);
    });
    const providers: PlanBProviders = {
      findCandidates: async () => {
        events.push("candidates:start");
        await Promise.resolve();
        events.push("candidates:end");
        return [candidate()];
      },
      getTravelMinutes,
      getWeatherNow: async () => {
        events.push("weather:start");
        await Promise.resolve();
        events.push("weather:end");
        return null;
      },
    };
    await getPlanB(makeSituation(), providers);
    expect(getTravelMinutes).toHaveBeenCalledTimes(1);
    expect(getTravelMinutes.mock.calls[0]).toHaveLength(3);
    expect(events.indexOf("weather:start")).toBeLessThan(
      events.indexOf("candidates:end"),
    );
    expect(events.indexOf("candidates:start")).toBeLessThan(
      events.indexOf("weather:end"),
    );
  });

  it("passes all candidates to the single travel-time call", async () => {
    const fakes = createFakeProviders();
    const all = await fakes.findCandidates(makeSituation());
    const getTravelMinutes = vi.fn(fakes.getTravelMinutes);
    await getPlanB(makeSituation(), { ...fakes, getTravelMinutes });
    expect(getTravelMinutes).toHaveBeenCalledTimes(1);
    expect(getTravelMinutes.mock.calls[0][1]).toEqual(all);
  });

  it("skips a candidate with a negative or non-finite travel time but keeps the others", async () => {
    const options = await getPlanB(
      makeSituation(),
      providersFor(
        [
          candidate({ placeId: "neg" }),
          candidate({ placeId: "nan" }),
          candidate({ placeId: "inf" }),
          candidate({ placeId: "ok" }),
        ],
        { neg: -5, nan: Number.NaN, inf: Number.POSITIVE_INFINITY, ok: 10 },
      ),
    );
    expect(options.map((o) => o.placeId)).toEqual(["ok"]);
  });

  it("returns one option when the same place ID is listed twice", async () => {
    const options = await getPlanB(
      makeSituation(),
      providersFor([candidate(), candidate()], { p1: 5 }),
    );
    expect(options).toHaveLength(1);
  });

  it("rounds fractional travel minutes up to whole minutes", async () => {
    const [option] = await getPlanB(
      makeSituation(),
      providersFor([candidate()], { p1: 5.5 }),
    );
    expect(option.travelMinutes).toBe(6);
    expect(option.suitableFor).toContain("6 min away");
  });

  it("uses the rounded-up travel time for the checks", async () => {
    // 15.2 minutes becomes 16, which is over the 15-minute limit for tired
    const options = await getPlanB(
      makeSituation({ disruption: { type: "tired" } }),
      providersFor([candidate()], { p1: 15.2 }),
    );
    expect(options).toEqual([]);
  });

  it("returns weather null when the weather provider throws immediately", async () => {
    const options = await getPlanB(
      makeSituation(),
      providersFor([candidate()], { p1: 10 }, () => {
        throw new Error("weather down");
      }),
    );
    expect(options).toHaveLength(1);
    expect(options[0].weather).toBeNull();
  });

  it("still returns options when the weather is unavailable or fails", async () => {
    for (const weather of [
      async () => null,
      async () => {
        throw new Error("weather down");
      },
    ]) {
      const options = await getPlanB(
        makeSituation(),
        providersFor([candidate()], { p1: 10 }, weather),
      );
      expect(options).toHaveLength(1);
      expect(options[0].weather).toBeNull();
    }
  });

  it("sick with children: a clinic and a pharmacy are offered, a spa is not (the bar is removed by the group check)", async () => {
    const places = [
      candidate({ placeId: "clinic", category: "clinic" }),
      candidate({ placeId: "pharmacy", category: "pharmacy" }),
      candidate({ placeId: "bar", category: "bar" }),
      candidate({ placeId: "spa", category: "spa" }),
    ];
    const options = await getPlanB(
      makeSituation({ disruption: { type: "sick" } }),
      providersFor(places, { clinic: 9, pharmacy: 5, bar: 3, spa: 4 }),
    );
    expect(options.map((o) => o.category)).toEqual(["pharmacy", "clinic"]);
  });

  it("sick with adults only: the allow-list drops a bar that the group check would allow", async () => {
    const places = [
      candidate({ placeId: "pharmacy", category: "pharmacy" }),
      candidate({ placeId: "bar", category: "bar" }),
    ];
    const options = await getPlanB(
      makeSituation({ group: adultsOnly, disruption: { type: "sick" } }),
      providersFor(places, { pharmacy: 5, bar: 3 }),
    );
    expect(options.map((o) => o.category)).toEqual(["pharmacy"]);
  });
  it("drops places in excludedPlaceIds before picking, so a refresh still fills the list with new places (REQ-2.5)", async () => {
    const places = [
      candidate({ placeId: "a", category: "museum" }),
      candidate({ placeId: "b", category: "museum" }),
      candidate({ placeId: "c", category: "museum" }),
      candidate({ placeId: "d", category: "cafe" }),
      candidate({ placeId: "e", category: "cinema" }),
    ];
    const travel = { a: 5, b: 6, c: 7, d: 8, e: 9 };
    const providers = providersFor(places, travel);
    const first = await getPlanB(makeSituation(), providers);
    const shown = first.map((o) => o.placeId);
    expect(shown).toHaveLength(3);

    const second = await getPlanB(
      makeSituation({ excludedPlaceIds: shown }),
      providers,
    );
    expect(second.length).toBeGreaterThanOrEqual(2);
    for (const option of second) {
      expect(shown).not.toContain(option.placeId);
    }
  });

  it("returns nothing when every candidate is excluded", async () => {
    const options = await getPlanB(
      makeSituation({ excludedPlaceIds: ["only"] }),
      providersFor([candidate({ placeId: "only" })], { only: 5 }),
    );
    expect(options).toEqual([]);
  });
});
