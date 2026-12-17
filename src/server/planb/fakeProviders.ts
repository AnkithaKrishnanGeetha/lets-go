import "server-only";
import type { Candidate } from "@/shared/candidate";
import type { PlanBProviders } from "./types";

type FakePlace = { candidate: Candidate; travelMinutes: number };

function place(
  placeId: string,
  name: string,
  category: string,
  openingHoursToday: Candidate["openingHoursToday"],
  travelMinutes: number,
): FakePlace {
  return {
    candidate: {
      placeId,
      name,
      category,
      location: { lat: 49.4, lng: 8.69 },
      openingHoursToday,
    },
    travelMinutes,
  };
}

// Development and test data only. Never shown to real users as real (build rules §15.4).
const FAKE_PLACES: FakePlace[] = [
  place(
    "fake-museum",
    "Technik Museum",
    "museum",
    { opensAt: "09:00", closesAt: "18:00" },
    12,
  ),
  place(
    "fake-cafe",
    "Café Rossi",
    "cafe",
    { opensAt: "08:00", closesAt: "20:00" },
    6,
  ),
  place(
    "fake-cinema",
    "Kino Capitol",
    "cinema",
    { opensAt: "10:00", closesAt: "22:30" },
    15,
  ),
  place(
    "fake-park",
    "Schlossgarten",
    "park",
    { opensAt: "06:00", closesAt: "21:00" },
    10,
  ),
  place(
    "fake-bar",
    "Cocktail Bar Ritz",
    "bar",
    { opensAt: "11:00", closesAt: "23:30" },
    8,
  ),
  place("fake-bookshop", "Hidden Gem Bookshop", "bookshop", null, 9),
  place(
    "fake-bakery",
    "Old Bakery",
    "bakery",
    { opensAt: "07:00", closesAt: "12:15" },
    5,
  ),
  place(
    "fake-funicular",
    "Königstuhl Funicular",
    "attraction",
    { opensAt: "09:00", closesAt: "19:00" },
    45,
  ),
];

export function createFakeProviders(): PlanBProviders {
  return {
    findCandidates: async () => FAKE_PLACES.map((fake) => fake.candidate),
    getTravelMinutes: async (_origin, candidates) =>
      new Map(
        candidates.flatMap((candidate) => {
          const fake = FAKE_PLACES.find(
            (item) => item.candidate.placeId === candidate.placeId,
          );
          return fake ? [[candidate.placeId, fake.travelMinutes] as const] : [];
        }),
      ),
    getWeatherNow: async () => ({
      temperatureC: 14,
      precipitationProbability: 80,
    }),
  };
}
