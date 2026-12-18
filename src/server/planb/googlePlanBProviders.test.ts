import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { withRequestId } from "@/server/logging/requestContext";
import { makeSituation } from "../../../test/fixtures/situation";
import { clearPlacesCache } from "@/server/providers/places";
import { clearWeatherCache } from "@/server/providers/weather";
import { getPlanB } from "./getPlanB";
import { createGoogleProviders } from "./googlePlanBProviders";

const fetchMock = vi.fn();

function googlePlace(id: string, name: string, type: string, lat: number) {
  return {
    id,
    displayName: { text: name },
    primaryType: type,
    types: [type],
    location: { latitude: lat, longitude: 8.69 },
    regularOpeningHours: {
      periods: [
        {
          open: { day: 0, hour: 9, minute: 0 },
          close: { day: 0, hour: 20, minute: 0 },
        },
      ],
    },
  };
}

/** Fake Google: places by included type, one route matrix answer. */
function installFakeGoogle(options: { sameInEveryType?: boolean } = {}) {
  fetchMock.mockImplementation(async (url: string, init: { body: string }) => {
    if (String(url).includes("open-meteo")) {
      const day = new URL(url).searchParams.get("start_date");
      const time = Array.from(
        { length: 24 },
        (_, h) => `${day}T${String(h).padStart(2, "0")}:00`,
      );
      return new Response(
        JSON.stringify({
          hourly: {
            time,
            temperature_2m: time.map(() => 14),
            precipitation_probability: time.map(() => 60),
            weather_code: time.map(() => 61),
          },
        }),
      );
    }
    const body = JSON.parse(init.body);
    if (String(url).includes("searchNearby")) {
      const type = body.includedTypes[0];
      const shared = googlePlace("shared", "Shared Place", "museum", 49.41);
      const own = googlePlace(`own-${type}`, `Own ${type}`, type, 49.412);
      return new Response(
        JSON.stringify({
          places: options.sameInEveryType ? [shared, own] : [own],
        }),
      );
    }
    // route matrix: 5 minutes for everyone
    return new Response(
      JSON.stringify(
        body.destinations.map((_: unknown, i: number) => ({
          destinationIndex: i,
          duration: "300s",
          condition: "ROUTE_EXISTS",
        })),
      ),
    );
  });
}

const callsTo = (part: string) =>
  fetchMock.mock.calls.filter(([url]) => String(url).includes(part));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-06-14T09:30:00Z"));
  clearPlacesCache();
  clearWeatherCache();
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("GOOGLE_MAPS_API_KEY", "test-key");
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("createGoogleProviders", () => {
  it("runs one search per place type and keeps a place found by several searches once", async () => {
    installFakeGoogle({ sameInEveryType: true });
    const providers = createGoogleProviders();
    const found = await providers.findCandidates(makeSituation());
    expect(callsTo("searchNearby")).toHaveLength(6); // rain: 6 types
    expect(found.filter((c) => c.placeId === "shared")).toHaveLength(1);
    expect(found).toHaveLength(7); // 6 own + 1 shared
  });

  it("one failed search does not break Plan B; all failing does", async () => {
    let call = 0;
    fetchMock.mockImplementation(async (url: string) => {
      if (!String(url).includes("searchNearby")) return new Response("[]");
      call++;
      if (call === 1) return new Response("{}", { status: 400 });
      return new Response(
        JSON.stringify({
          places: [googlePlace(`p${call}`, "P", "museum", 49.41)],
        }),
      );
    });
    const found = await createGoogleProviders().findCandidates(makeSituation());
    expect(found.length).toBe(5); // 6 searches, 1 failed

    clearPlacesCache();
    fetchMock.mockImplementation(
      async () => new Response("{}", { status: 400 }),
    );
    await expect(
      createGoogleProviders().findCandidates(makeSituation()),
    ).rejects.toMatchObject({ code: "google_places_http_400" });
  });

  it("a place open from Sunday 09:00 to Monday 09:00 is not offered before 09:00 (no 24 h misreading)", async () => {
    fetchMock.mockImplementation(
      async (url: string, init: { body: string }) => {
        if (String(url).includes("searchNearby")) {
          const body = JSON.parse(init.body);
          if (body.includedTypes[0] !== "museum") {
            return new Response(JSON.stringify({ places: [] }));
          }
          return new Response(
            JSON.stringify({
              places: [
                {
                  ...googlePlace("long", "Long Opening", "museum", 49.41),
                  regularOpeningHours: {
                    periods: [
                      {
                        open: { day: 0, hour: 9, minute: 0 },
                        close: { day: 1, hour: 9, minute: 0 },
                      },
                    ],
                  },
                },
              ],
            }),
          );
        }
        return new Response(
          JSON.stringify([
            {
              destinationIndex: 0,
              duration: "300s",
              condition: "ROUTE_EXISTS",
            },
          ]),
        );
      },
    );
    // 2026-06-14 is a Sunday. Leaving at 08:00 means arriving at 08:05, before it opens.
    const early = await getPlanB(
      makeSituation({ now: { day: "2026-06-14", time: "08:00" } }),
      createGoogleProviders(),
    );
    expect(early).toEqual([]);
    clearPlacesCache();
    const later = await getPlanB(
      makeSituation({ now: { day: "2026-06-14", time: "10:00" } }),
      createGoogleProviders(),
    );
    expect(later.map((o) => o.placeId)).toEqual(["long"]);
  });

  it("runs the searches at the same time", async () => {
    let running = 0;
    let maxRunning = 0;
    fetchMock.mockImplementation(async () => {
      running++;
      maxRunning = Math.max(maxRunning, running);
      await new Promise((resolve) => setTimeout(resolve, 10));
      running--;
      return new Response(JSON.stringify({ places: [] }));
    });
    await createGoogleProviders().findCandidates(makeSituation());
    expect(maxRunning).toBeGreaterThan(1);
  });

  it("sends only pre-filtered places to the route matrix", async () => {
    fetchMock.mockImplementation(async (url: string) => {
      if (String(url).includes("searchNearby")) {
        return new Response(
          JSON.stringify({
            places: [
              googlePlace("near", "Near", "museum", 49.41),
              googlePlace("far", "Far", "museum", 49.6), // ~21 km, too far on foot
            ],
          }),
        );
      }
      return new Response(
        JSON.stringify([
          {
            destinationIndex: 0,
            duration: "300s",
            condition: "ROUTE_EXISTS",
          },
        ]),
      );
    });
    const providers = createGoogleProviders();
    const situation = makeSituation({ disruption: { type: "sick" } });
    const found = await providers.findCandidates(situation);
    expect(found.map((c) => c.placeId)).toEqual(["near"]);
    await providers.getTravelMinutes(
      situation.location,
      found,
      situation.transport,
    );
    const matrixBody = JSON.parse(callsTo("computeRouteMatrix")[0][1].body);
    expect(matrixBody.destinations).toHaveLength(1);
  });

  it("works end to end with getPlanB: 2-3 options and exactly one route matrix call", async () => {
    installFakeGoogle();
    const options = await getPlanB(makeSituation(), createGoogleProviders());
    expect(options.length).toBeGreaterThanOrEqual(2);
    expect(options.length).toBeLessThanOrEqual(3);
    expect(callsTo("computeRouteMatrix")).toHaveLength(1);
    expect(
      options.every(
        (o) =>
          o.travelMinutes === 5 &&
          o.weather?.temperatureC === 14 &&
          o.weather.precipitationProbability === 60,
      ),
    ).toBe(true);
    expect(callsTo("open-meteo")).toHaveLength(1);
  });

  it("still returns options, with weather null, when Open-Meteo is down", async () => {
    installFakeGoogle();
    const google = fetchMock.getMockImplementation()!;
    fetchMock.mockImplementation(async (url: string, init: { body: string }) =>
      String(url).includes("open-meteo")
        ? new Response("{}", { status: 503 })
        : google(url, init),
    );
    const options = await getPlanB(makeSituation(), createGoogleProviders());
    expect(options.length).toBeGreaterThanOrEqual(2);
    expect(options.every((o) => o.weather === null)).toBe(true);
  });

  it("does not show a holiday closure even when the regular schedule is open", async () => {
    fetchMock.mockImplementation(
      async () =>
        new Response(
          JSON.stringify({
            places: [
              {
                ...googlePlace("holiday", "Museum", "museum", 49.41),
                utcOffsetMinutes: 120,
                currentOpeningHours: {
                  periods: [
                    {
                      open: {
                        day: 1,
                        hour: 9,
                        minute: 0,
                        date: { year: 2026, month: 6, day: 15 },
                      },
                      close: {
                        day: 1,
                        hour: 18,
                        minute: 0,
                        date: { year: 2026, month: 6, day: 15 },
                      },
                    },
                  ],
                },
              },
            ],
          }),
        ),
    );
    expect(await getPlanB(makeSituation(), createGoogleProviders())).toEqual(
      [],
    );
    expect(callsTo("computeRouteMatrix")).toHaveLength(0);
  });

  it("does not apply tonight's overnight hours to a morning when yesterday was closed", async () => {
    fetchMock.mockImplementation(
      async () =>
        new Response(
          JSON.stringify({
            places: [
              {
                ...googlePlace("night", "Museum", "museum", 49.41),
                regularOpeningHours: {
                  periods: [
                    {
                      open: { day: 0, hour: 18, minute: 0 },
                      close: { day: 1, hour: 2, minute: 0 },
                    },
                  ],
                },
              },
            ],
          }),
        ),
    );
    const situation = makeSituation({
      now: { day: "2026-06-14", time: "00:30" },
    });
    expect(await getPlanB(situation, createGoogleProviders())).toEqual([]);
    expect(callsTo("computeRouteMatrix")).toHaveLength(0);
  });

  it("keeps yesterday's actual overnight carryover open at a morning arrival", async () => {
    fetchMock.mockImplementation(async (url: string) => {
      if (String(url).includes("searchNearby")) {
        return new Response(
          JSON.stringify({
            places: [
              {
                ...googlePlace("night", "Museum", "museum", 49.41),
                regularOpeningHours: {
                  periods: [
                    {
                      open: { day: 6, hour: 18, minute: 0 },
                      close: { day: 0, hour: 2, minute: 0 },
                    },
                  ],
                },
              },
            ],
          }),
        );
      }
      return new Response(
        JSON.stringify([
          {
            destinationIndex: 0,
            duration: "300s",
            condition: "ROUTE_EXISTS",
          },
        ]),
      );
    });
    const situation = makeSituation({
      now: { day: "2026-06-14", time: "00:30" },
    });
    const options = await getPlanB(situation, createGoogleProviders());
    expect(options).toHaveLength(1);
    expect(options[0].checks.open).toBe("passed");
    expect(options[0].openingHoursToday).toEqual({
      opensAt: "00:00",
      closesAt: "02:00",
    });
    expect(callsTo("computeRouteMatrix")).toHaveLength(1);
  });

  it("puts the same request ID on every log line of one request", async () => {
    vi.stubEnv("LOG_LEVEL", "debug");
    const lines: string[] = [];
    vi.spyOn(console, "log").mockImplementation(
      (l: string) => void lines.push(l),
    );
    installFakeGoogle();
    // The route sets the request ID around the whole engine run; the picker is not a provider.
    await withRequestId("req-42", () =>
      getPlanB(makeSituation(), createGoogleProviders("req-42")),
    );
    const entries = lines.map((l) => JSON.parse(l));
    expect(entries.length).toBeGreaterThan(5);
    expect(entries.every((e) => e.requestId === "req-42")).toBe(true);
    const files = new Set(entries.map((e) => e.file).filter(Boolean));
    expect(files).toContain("planb/googlePlanBProviders.ts");
    expect(files).toContain("providers/places.ts");
    expect(files).toContain("providers/routes.ts");
    // The picker is traced too: its log lines must carry the request ID as well (follow-up F8).
    expect(files).toContain("planb/pickOptions.ts");
    expect(lines.join("")).not.toContain("test-key");
  });
});
