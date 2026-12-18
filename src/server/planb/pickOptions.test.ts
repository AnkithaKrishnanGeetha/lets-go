import { describe, expect, it } from "vitest";
import type { Option } from "@/shared/option";
import { makeSituation } from "../../../test/fixtures/situation";
import { pickOptions } from "./pickOptions";

function option(overrides: Partial<Option> = {}): Option {
  return {
    id: "id-1",
    placeId: "p1",
    name: "Place",
    category: "museum",
    location: { lat: 49.4, lng: 8.69 },
    travelMinutes: 10,
    openingHoursToday: { opensAt: "09:00", closesAt: "20:00" },
    weather: null,
    suitableFor: "x",
    beforeTime: "22:00",
    checks: {
      open: "passed",
      reachable: "passed",
      groupFit: "passed",
      timeWindow: "passed",
    },
    ...overrides,
  };
}

const situationFor = (
  type: "rain" | "tired" | "sick" | "bored" | "traffic" | "free_text",
) => makeSituation({ disruption: { type } });
const categories = (options: Option[]) => options.map((o) => o.category);

describe("pickOptions", () => {
  it("rain: indoor places come before a closer park or historical place", async () => {
    const picked = await pickOptions(situationFor("rain"), [
      option({ id: "a", placeId: "a", category: "park", travelMinutes: 2 }),
      option({
        id: "b",
        placeId: "b",
        category: "historical",
        travelMinutes: 3,
      }),
      option({ id: "c", placeId: "c", category: "museum", travelMinutes: 20 }),
      option({ id: "d", placeId: "d", category: "cafe", travelMinutes: 25 }),
    ]);
    // museum (20 min) and cafe (25 min) are preferred for rain, so they come first, closest first.
    expect(categories(picked)).toEqual(["museum", "cafe", "park"]);
  });

  it("bored: historical, attraction and park come before a closer cinema, closest first among them", async () => {
    const picked = await pickOptions(situationFor("bored"), [
      option({ placeId: "a", category: "cinema", travelMinutes: 2 }),
      option({ placeId: "b", category: "park", travelMinutes: 20 }),
      option({ placeId: "c", category: "historical", travelMinutes: 25 }),
      option({ placeId: "d", category: "attraction", travelMinutes: 8 }),
    ]);
    expect(categories(picked)).toEqual(["attraction", "park", "historical"]);
  });

  it("bored: museum, cafe and cinema (second tier) come after the sights, before other places", async () => {
    const picked = await pickOptions(situationFor("bored"), [
      option({ placeId: "a", category: "bookshop", travelMinutes: 1 }),
      option({ placeId: "b", category: "cafe", travelMinutes: 9 }),
      option({ placeId: "c", category: "park", travelMinutes: 28 }),
    ]);
    expect(categories(picked)).toEqual(["park", "cafe", "bookshop"]);
  });

  it("rain: inside the preferred categories the closest place comes first", async () => {
    const picked = await pickOptions(situationFor("rain"), [
      option({ placeId: "a", category: "museum", travelMinutes: 25 }),
      option({ placeId: "b", category: "cafe", travelMinutes: 2 }),
    ]);
    expect(categories(picked)).toEqual(["cafe", "museum"]);
  });

  it("tired: inside the preferred categories the closest place comes first", async () => {
    const picked = await pickOptions(situationFor("tired"), [
      option({ placeId: "a", category: "cafe", travelMinutes: 14 }),
      option({ placeId: "b", category: "cinema", travelMinutes: 2 }),
    ]);
    expect(categories(picked)).toEqual(["cinema", "cafe"]);
  });

  it("tired: a park is preferred when no rain is likely", async () => {
    const picked = await pickOptions(situationFor("tired"), [
      option({ placeId: "a", category: "cafe", travelMinutes: 2 }),
      option({ placeId: "b", category: "museum", travelMinutes: 1 }),
      option({ placeId: "c", category: "park", travelMinutes: 9 }),
    ]);
    expect(categories(picked)).toEqual(["cafe", "park", "museum"]);
  });

  it("tired: a park is not preferred when rain is likely", async () => {
    const rainy = { temperatureC: 12, precipitationProbability: 80 };
    const picked = await pickOptions(situationFor("tired"), [
      option({
        placeId: "a",
        category: "park",
        travelMinutes: 1,
        weather: rainy,
      }),
      option({
        placeId: "b",
        category: "museum",
        travelMinutes: 2,
        weather: rainy,
      }),
      option({
        placeId: "c",
        category: "cafe",
        travelMinutes: 9,
        weather: rainy,
      }),
    ]);
    // The cafe is preferred; park and museum are not, so the closer park follows by travel time.
    expect(categories(picked)).toEqual(["cafe", "park", "museum"]);
  });

  it("sick: only pharmacy and cafe, closest first, the museum is left out", async () => {
    const picked = await pickOptions(situationFor("sick"), [
      option({ placeId: "a", category: "museum", travelMinutes: 1 }),
      option({ placeId: "b", category: "pharmacy", travelMinutes: 8 }),
      option({ placeId: "c", category: "cafe", travelMinutes: 9 }),
    ]);
    expect(categories(picked)).toEqual(["pharmacy", "cafe"]);
  });

  it("same tier: shorter travel time first, then placeId for a stable order", async () => {
    const picked = await pickOptions(situationFor("rain"), [
      option({ placeId: "b", category: "museum", travelMinutes: 10 }),
      option({ placeId: "a", category: "cafe", travelMinutes: 10 }),
      option({ placeId: "c", category: "cinema", travelMinutes: 4 }),
    ]);
    expect(picked.map((o) => o.placeId)).toEqual(["c", "a", "b"]);
  });

  it("known opening hours come before unknown ones in the same category", async () => {
    const picked = await pickOptions(situationFor("rain"), [
      option({ placeId: "a", travelMinutes: 2, openingHoursToday: null }),
      option({ placeId: "b", travelMinutes: 9 }),
    ]);
    expect(picked.map((o) => o.placeId)).toEqual(["b", "a"]);
  });

  it("keeps a place with unknown opening hours when nothing else is left", async () => {
    const picked = await pickOptions(situationFor("rain"), [
      option({ openingHoursToday: null }),
    ]);
    expect(picked).toHaveLength(1);
    expect(picked[0].suitableFor).toContain("opening hours unknown");
  });

  it("returns at most 3, fewer when fewer exist, and [] for none", async () => {
    const many = ["museum", "cafe", "cinema", "aquarium", "spa"].map((c) =>
      option({ placeId: c, category: c }),
    );
    expect(await pickOptions(situationFor("rain"), many)).toHaveLength(3);
    expect(
      await pickOptions(situationFor("rain"), many.slice(0, 2)),
    ).toHaveLength(2);
    expect(await pickOptions(situationFor("rain"), [])).toEqual([]);
  });

  it("fills the list with non-preferred places when there are too few preferred ones", async () => {
    const picked = await pickOptions(situationFor("rain"), [
      option({ placeId: "a", category: "museum" }),
      option({ placeId: "b", category: "bookshop", travelMinutes: 3 }),
      option({ placeId: "c", category: "bakery", travelMinutes: 5 }),
    ]);
    expect(categories(picked)).toEqual(["museum", "bookshop", "bakery"]);
  });

  it("changes only the order and the hint, never facts or check results", async () => {
    const input = option({
      checks: {
        open: "unknown",
        reachable: "passed",
        groupFit: "passed",
        timeWindow: "passed",
      },
      openingHoursToday: null,
    });
    const [picked] = await pickOptions(situationFor("rain"), [input]);
    expect({ ...picked, suitableFor: "" }).toEqual({
      ...input,
      suitableFor: "",
    });
    expect(picked.suitableFor).toBe(
      "Indoor · 10 min away · opening hours unknown",
    );
  });

  it("tired: rain chance of exactly 50% demotes the park, 49% does not", async () => {
    const candidates = (precipitationProbability: number) => {
      const weather = { temperatureC: 10, precipitationProbability };
      return [
        option({ placeId: "p", category: "park", travelMinutes: 1, weather }),
        option({ placeId: "c", category: "cafe", travelMinutes: 9, weather }),
      ];
    };
    // 49%: park and cafe are both preferred, so the closer park is first.
    expect(
      categories(await pickOptions(situationFor("tired"), candidates(49))),
    ).toEqual(["park", "cafe"]);
    // 50%: only the cafe is preferred.
    expect(
      categories(await pickOptions(situationFor("tired"), candidates(50))),
    ).toEqual(["cafe", "park"]);
  });

  it("tired: without weather the park stays preferred", async () => {
    const picked = await pickOptions(situationFor("tired"), [
      option({
        placeId: "p",
        category: "park",
        travelMinutes: 1,
        weather: null,
      }),
      option({
        placeId: "c",
        category: "cafe",
        travelMinutes: 9,
        weather: null,
      }),
    ]);
    expect(categories(picked)).toEqual(["park", "cafe"]);
  });

  it("sick: pharmacy and clinic come before a closer cafe", async () => {
    const picked = await pickOptions(situationFor("sick"), [
      option({ placeId: "a", category: "cafe", travelMinutes: 1 }),
      option({ placeId: "b", category: "clinic", travelMinutes: 12 }),
      option({ placeId: "c", category: "pharmacy", travelMinutes: 8 }),
    ]);
    expect(categories(picked)).toEqual(["pharmacy", "clinic", "cafe"]);
  });

  it("clinics are never picked for other reasons, even if nothing else is left", async () => {
    for (const type of [
      "rain",
      "tired",
      "bored",
      "traffic",
      "free_text",
    ] as const) {
      const picked = await pickOptions(situationFor(type), [
        option({ placeId: "a", category: "clinic" }),
      ]);
      expect(picked).toEqual([]);
    }
  });

  it("sick: a bar, spa or restaurant is never picked, even if nothing else is left", async () => {
    const picked = await pickOptions(situationFor("sick"), [
      option({ placeId: "a", category: "bar" }),
      option({ placeId: "b", category: "spa" }),
      option({ placeId: "c", category: "restaurant" }),
    ]);
    expect(picked).toEqual([]);
  });
});
