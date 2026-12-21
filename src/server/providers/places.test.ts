import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { tripSchema } from "@/shared/trip";
import { candidateSchema } from "@/shared/candidate";
import { categoryFromGoogle } from "./placeTypes";
import { clearPlacesCache, searchDestinations, searchPlaces } from "./places";

const fetchMock = vi.fn();
const input = {
  center: { lat: 49.4077, lng: 8.6908 },
  googleType: "museum",
  radiusMeters: 3000,
  now: { day: "2026-06-14", time: "11:30" }, // a Sunday
};

function place(overrides: Record<string, unknown> = {}) {
  return {
    id: "places-1",
    displayName: { text: "Technik Museum" },
    primaryType: "museum",
    types: ["museum", "point_of_interest"],
    location: { latitude: 49.41, longitude: 8.69 },
    regularOpeningHours: {
      periods: [
        {
          open: { day: 0, hour: 9, minute: 0 },
          close: { day: 0, hour: 18, minute: 0 },
        },
      ],
    },
    ...overrides,
  };
}
function respond(body: unknown, status = 200) {
  fetchMock.mockResolvedValueOnce(
    new Response(JSON.stringify(body), { status }),
  );
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-06-14T09:30:00Z"));
  clearPlacesCache();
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

describe("searchPlaces", () => {
  it("maps a Google response to valid candidates", async () => {
    respond({ places: [place()] });
    const result = await searchPlaces(input);
    expect(result).toEqual([
      {
        placeId: "places-1",
        name: "Technik Museum",
        category: "museum",
        location: { lat: 49.41, lng: 8.69 },
        openingHoursToday: { opensAt: "09:00", closesAt: "18:00" },
      },
    ]);
    expect(candidateSchema.safeParse(result[0]).success).toBe(true);
  });

  it("gives unknown opening hours as null and drops places closed all day", async () => {
    respond({
      places: [
        place({ id: "no-hours", regularOpeningHours: undefined }),
        place({
          id: "closed-today",
          regularOpeningHours: {
            periods: [
              {
                open: { day: 1, hour: 9, minute: 0 },
                close: { day: 1, hour: 17, minute: 0 },
              },
            ],
          },
        }),
      ],
    });
    const result = await searchPlaces(input);
    expect(result.map((c) => c.placeId)).toEqual(["no-hours"]);
    expect(result[0].openingHoursToday).toBeNull();
  });

  it("sends the field mask and the key in headers, never in the URL", async () => {
    respond({ places: [] });
    await searchPlaces(input);
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).not.toContain("test-key");
    expect(String(url)).not.toContain("key=");
    expect(init.headers["X-Goog-Api-Key"]).toBe("test-key");
    expect(init.headers["X-Goog-FieldMask"]).toBe(
      "places.id,places.displayName,places.primaryType,places.types,places.location,places.businessStatus,places.regularOpeningHours,places.currentOpeningHours,places.utcOffsetMinutes,places.addressComponents",
    );
    const body = JSON.parse(init.body);
    expect(body.includedTypes).toEqual(["museum"]);
    expect(body.locationRestriction.circle.radius).toBe(3000);
  });

  it("drops explicitly empty regular or current schedules, keeping missing hours unknown", async () => {
    respond({
      places: [
        place({ id: "empty-regular", regularOpeningHours: { periods: [] } }),
        place({
          id: "holiday",
          utcOffsetMinutes: 120,
          currentOpeningHours: { periods: [] },
        }),
        place({ id: "missing", regularOpeningHours: undefined }),
      ],
    });
    const result = await searchPlaces(input);
    expect(result.map((c) => c.placeId)).toEqual(["missing"]);
    expect(result[0].openingHoursToday).toBeNull();
  });

  it("uses date-specific hours instead of the regular schedule", async () => {
    respond({
      places: [
        place({
          utcOffsetMinutes: 120,
          currentOpeningHours: {
            periods: [
              {
                open: {
                  day: 0,
                  hour: 10,
                  minute: 0,
                  date: { year: 2026, month: 6, day: 14 },
                },
                close: {
                  day: 0,
                  hour: 13,
                  minute: 0,
                  date: { year: 2026, month: 6, day: 14 },
                },
              },
            ],
          },
        }),
      ],
    });
    expect((await searchPlaces(input))[0].openingHoursToday).toEqual({
      opensAt: "10:00",
      closesAt: "13:00",
    });
    // The same weekday in the following week uses regular hours, even from the cache.
    const nextWeek = await searchPlaces({
      ...input,
      now: { day: "2026-06-21", time: "11:30" },
    });
    expect(nextWeek[0].openingHoursToday).toEqual({
      opensAt: "09:00",
      closesAt: "18:00",
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("uses the place's local date at fetch time to determine current-hours coverage", async () => {
    vi.setSystemTime(new Date("2026-06-13T23:30:00Z"));
    respond({
      places: [
        place({
          utcOffsetMinutes: 120,
          currentOpeningHours: { periods: [] },
        }),
      ],
    });
    expect(await searchPlaces(input)).toEqual([]);
    // Six days ahead is still covered, seven days ahead is not.
    expect(
      await searchPlaces({
        ...input,
        now: { day: "2026-06-20", time: "11:30" },
      }),
    ).toEqual([]);
    expect(
      await searchPlaces({
        ...input,
        now: { day: "2026-06-21", time: "11:30" },
      }),
    ).toHaveLength(1);
  });

  it("does not replace missing current periods or an unknown local date with regular hours", async () => {
    respond({
      places: [
        place({
          id: "missing-periods",
          utcOffsetMinutes: 120,
          currentOpeningHours: {},
        }),
        place({ id: "missing-offset", currentOpeningHours: { periods: [] } }),
      ],
    });
    const found = await searchPlaces(input);
    expect(found).toHaveLength(2);
    expect(found.every((c) => c.openingHoursToday === null)).toBe(true);
  });

  it("rejects malformed current-hours dates and offsets without dropping valid places", async () => {
    respond({
      places: [
        place({
          id: "bad-date",
          currentOpeningHours: {
            periods: [
              {
                open: {
                  day: 0,
                  hour: 9,
                  minute: 0,
                  date: { year: 2026, month: 2, day: 30 },
                },
              },
            ],
          },
        }),
        place({ id: "bad-offset", utcOffsetMinutes: 1500 }),
        place({ id: "valid" }),
      ],
    });
    expect((await searchPlaces(input)).map((c) => c.placeId)).toEqual([
      "valid",
    ]);
  });

  it("throws a clear error for a Google error status, without the key", async () => {
    respond({ error: { message: "denied" } }, 403);
    const error = await searchPlaces(input).catch((e: Error) => e);
    expect(error).toMatchObject({ code: "google_places_http_403" });
    expect(String((error as Error).message)).not.toContain("test-key");
  });

  it("rejects an answer with the wrong overall shape", async () => {
    respond({ places: "nope" });
    await expect(searchPlaces(input)).rejects.toMatchObject({
      code: "google_places_bad_response",
    });
  });

  it("drops places that are not operational (closed temporarily or for good), keeps missing status", async () => {
    respond({
      places: [
        place({ id: "gone", businessStatus: "CLOSED_PERMANENTLY" }),
        place({ id: "renovation", businessStatus: "CLOSED_TEMPORARILY" }),
        place({ id: "ok", businessStatus: "OPERATIONAL" }),
        place({ id: "no-status" }),
      ],
    });
    const result = await searchPlaces(input);
    expect(result.map((c) => c.placeId)).toEqual(["ok", "no-status"]);
  });

  it("a 200 answer that is not JSON becomes a ProviderError", async () => {
    fetchMock.mockResolvedValueOnce(new Response("<html>oops</html>"));
    await expect(searchPlaces(input)).rejects.toMatchObject({
      code: "google_places_bad_response",
    });
  });

  it("skips bad places (out-of-range location, hour 99) and keeps the good ones", async () => {
    respond({
      places: [
        place({ id: "bad-lat", location: { latitude: 200, longitude: 8 } }),
        place({
          id: "bad-hour",
          regularOpeningHours: {
            periods: [{ open: { day: 0, hour: 99, minute: 0 } }],
          },
        }),
        place({ id: "bad-name", displayName: { text: "x".repeat(500) } }),
        place({ id: "good" }),
      ],
    });
    const result = await searchPlaces(input);
    expect(result.map((c) => c.placeId)).toEqual(["good"]);
  });

  it("leaves out a place with unknown hours AND unknown category, keeps unknown hours alone and unknown category alone", async () => {
    respond({
      places: [
        place({
          id: "both-unknown",
          primaryType: "mystery",
          types: ["x"],
          regularOpeningHours: undefined,
        }),
        place({ id: "hours-unknown", regularOpeningHours: undefined }),
        place({ id: "category-unknown", primaryType: "mystery", types: ["x"] }),
      ],
    });
    const result = await searchPlaces(input);
    expect(result.map((c) => c.placeId)).toEqual([
      "hours-unknown",
      "category-unknown",
    ]);
  });

  it("drops a generic area record (name = town of its own address) and keeps a real place", async () => {
    respond({
      places: [
        place({
          id: "area",
          displayName: { text: "Heidelberg" },
          addressComponents: [
            { longText: "Fahrtgasse", types: ["route"] },
            {
              longText: "Altstadt",
              types: ["sublocality_level_1", "sublocality"],
            },
            { longText: "Heidelberg", types: ["locality", "political"] },
          ],
          regularOpeningHours: undefined,
        }),
        place({
          id: "real",
          displayName: { text: "Europa - Center" },
          addressComponents: [
            {
              longText: "Heidelberger Altstadt",
              types: ["sublocality_level_1", "sublocality"],
            },
            { longText: "Heidelberg", types: ["locality", "political"] },
          ],
          regularOpeningHours: undefined,
        }),
      ],
    });
    const result = await searchPlaces(input);
    expect(result.map((c) => c.placeId)).toEqual(["real"]);
  });

  it("keeps a place whose address component has no types or text (seen in real Google data)", async () => {
    respond({
      places: [
        place({
          id: "odd-address",
          addressComponents: [
            { longText: "Hauptstraße", types: ["route"] },
            { longText: "69117" },
            { types: ["country"] },
          ],
        }),
      ],
    });
    const result = await searchPlaces(input);
    expect(result.map((c) => c.placeId)).toEqual(["odd-address"]);
  });

  it("keeps the old town as a historical place: only a name that is just the town is dropped", async () => {
    respond({
      places: [
        place({
          id: "altstadt",
          displayName: { text: "Historische Altstadt Heidelberg" },
          primaryType: "historical_landmark",
          types: ["historical_landmark", "historical_place"],
          addressComponents: [
            {
              longText: "Altstadt",
              types: ["sublocality_level_1", "sublocality"],
            },
            { longText: "Heidelberg", types: ["locality", "political"] },
          ],
          regularOpeningHours: undefined,
        }),
        place({
          id: "town",
          displayName: { text: "Heidelberg" },
          primaryType: "historical_landmark",
          types: ["historical_landmark"],
          addressComponents: [
            { longText: "Heidelberg", types: ["locality", "political"] },
          ],
          regularOpeningHours: undefined,
        }),
      ],
    });
    const result = await searchPlaces(input);
    expect(result.map((c) => [c.placeId, c.category])).toEqual([
      ["altstadt", "historical"],
    ]);
    expect(result[0].openingHoursToday).toBeNull();
  });

  it("a mixed attraction + night club reaches the engine as a nightclub, so it is excluded for children", async () => {
    respond({
      places: [
        place({
          id: "mixed",
          primaryType: "tourist_attraction",
          types: ["tourist_attraction", "night_club"],
        }),
      ],
    });
    const result = await searchPlaces(input);
    expect(result[0].category).toBe("nightclub");
  });

  it("an odd Google type like 'constructor' falls back to the generic category", async () => {
    respond({
      places: [place({ primaryType: "constructor", types: ["toString"] })],
    });
    const result = await searchPlaces(input);
    expect(result[0].category).toBe("place");
  });

  it("files a medical practice as clinic even if Google also lists it as a spa", async () => {
    respond({
      places: [
        place({
          id: "doctor-1",
          displayName: { text: "Hautarztpraxis" },
          primaryType: "dermatologist",
          types: ["dermatologist", "doctor", "health", "spa"],
        }),
        place({
          id: "spa-1",
          displayName: { text: "Therme" },
          primaryType: "spa",
          types: ["spa"],
        }),
        place({
          id: "hospital-1",
          displayName: { text: "Klinikum" },
          primaryType: "hospital",
          types: ["hospital", "health"],
        }),
      ],
    });
    const result = await searchPlaces(input);
    expect(result.map((c) => [c.placeId, c.category])).toEqual([
      ["doctor-1", "clinic"],
      ["spa-1", "spa"],
      ["hospital-1", "clinic"],
    ]);
  });

  it("gives a clear timeout error and passes a timeout signal to fetch", async () => {
    fetchMock.mockRejectedValueOnce(
      new DOMException("timed out", "TimeoutError"),
    );
    await expect(searchPlaces(input)).rejects.toMatchObject({
      code: "google_timeout",
    });
    respond({ places: [] });
    await searchPlaces({ ...input, googleType: "cafe" });
    expect(fetchMock.mock.calls[1][1].signal).toBeInstanceOf(AbortSignal);
  });

  it("keeps at most 500 cache entries, dropping the oldest", async () => {
    fetchMock.mockImplementation(
      async () => new Response(JSON.stringify({ places: [] })),
    );
    for (let i = 0; i < 501; i++) {
      await searchPlaces({
        ...input,
        center: { lat: 10 + i * 0.01, lng: 8 },
      });
    }
    expect(fetchMock).toHaveBeenCalledTimes(501);
    // The newest is still cached, the oldest was dropped.
    await searchPlaces({ ...input, center: { lat: 10 + 500 * 0.01, lng: 8 } });
    expect(fetchMock).toHaveBeenCalledTimes(501);
    await searchPlaces({ ...input, center: { lat: 10, lng: 8 } });
    expect(fetchMock).toHaveBeenCalledTimes(502);
  });

  it("asks Google once for the same search within 5 minutes, again for another place or later", async () => {
    vi.useFakeTimers();
    respond({ places: [place()] });
    await searchPlaces(input);
    await searchPlaces(input);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    respond({ places: [] });
    await searchPlaces({ ...input, center: { lat: 50.1, lng: 8.69 } });
    expect(fetchMock).toHaveBeenCalledTimes(2);

    vi.advanceTimersByTime(5 * 60 * 1000 + 1);
    respond({ places: [] });
    await searchPlaces(input);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});

describe("categoryFromGoogle", () => {
  it("maps adult-only types to the names checkGroupFit excludes", () => {
    expect(categoryFromGoogle("bar", [])).toBe("bar");
    expect(categoryFromGoogle("night_club", [])).toBe("nightclub");
    expect(categoryFromGoogle("casino", [])).toBe("casino");
    expect(categoryFromGoogle("movie_theater", [])).toBe("cinema");
  });

  it("files historical places, castles and parks, and lets a specific type beat 'attraction' (real Google data)", () => {
    expect(categoryFromGoogle("historical_landmark", [])).toBe("historical");
    expect(
      categoryFromGoogle("castle", ["castle", "tourist_attraction", "museum"]),
    ).toBe("historical");
    // Bismarckplatz City Park: state_park, tourist_attraction, park
    expect(
      categoryFromGoogle("state_park", [
        "state_park",
        "tourist_attraction",
        "park",
      ]),
    ).toBe("park");
    // Not primary, but a park type listed after tourist_attraction still wins over the general label.
    expect(categoryFromGoogle(undefined, ["tourist_attraction", "park"])).toBe(
      "park",
    );
    // Only the general label: stays an attraction (zoo, plaza).
    expect(categoryFromGoogle("zoo", ["zoo", "tourist_attraction"])).toBe(
      "attraction",
    );
    // An adult-only type still wins over the general label (group fit stays safe).
    expect(
      categoryFromGoogle(undefined, ["tourist_attraction", "night_club"]),
    ).toBe("nightclub");
  });

  it("an adult-only type beats the main type for mixed places, so they cannot pass the child check", () => {
    // Reviewer cases
    expect(
      categoryFromGoogle("tourist_attraction", [
        "tourist_attraction",
        "night_club",
      ]),
    ).toBe("nightclub");
    expect(categoryFromGoogle(undefined, ["museum", "night_club"])).toBe(
      "nightclub",
    );
    expect(categoryFromGoogle("museum", ["museum", "casino"])).toBe("casino");
    expect(
      categoryFromGoogle("sports_complex", ["sports_complex", "bar"]),
    ).toBe("bar");
    // A night club or casino is not tolerated even as a side type of a restaurant or café
    expect(categoryFromGoogle("restaurant", ["restaurant", "night_club"])).toBe(
      "nightclub",
    );
    expect(categoryFromGoogle("cafe", ["cafe", "casino"])).toBe("casino");
  });

  it("a café or restaurant with a side 'bar' stays a café or restaurant (real Heidelberg data)", () => {
    expect(
      categoryFromGoogle("cafe", [
        "cafe",
        "breakfast_restaurant",
        "brunch_restaurant",
        "bar",
      ]),
    ).toBe("cafe");
    expect(
      categoryFromGoogle("cafe", [
        "cafe",
        "breakfast_restaurant",
        "bar",
        "restaurant",
      ]),
    ).toBe("cafe");
    expect(
      categoryFromGoogle("restaurant", [
        "restaurant",
        "movie_theater",
        "cocktail_bar",
        "cafe",
        "bar",
      ]),
    ).toBe("restaurant");
    expect(categoryFromGoogle("coffee_shop", ["coffee_shop", "bar"])).toBe(
      "cafe",
    );
  });

  it("falls back to another known type, then to a generic category", () => {
    expect(categoryFromGoogle("unknown_type", ["x", "park"])).toBe("park");
    expect(categoryFromGoogle(undefined, ["x"])).toBe("place");
  });
});

describe("searchDestinations", () => {
  it("maps results to the trip destination shape", async () => {
    respond({
      places: [
        {
          id: "dest-1",
          displayName: { text: "Heidelberg" },
          location: { latitude: 49.3988, longitude: 8.6724 },
        },
      ],
    });
    const result = await searchDestinations("Heidelberg");
    expect(result).toEqual([
      {
        name: "Heidelberg",
        placeId: "dest-1",
        location: { lat: 49.3988, lng: 8.6724 },
      },
    ]);
    expect(tripSchema.shape.destination.safeParse(result[0]).success).toBe(
      true,
    );
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toMatchObject({
      textQuery: "Heidelberg",
    });
  });

  it("cuts a very long query to 100 characters before sending it", async () => {
    respond({ places: [] });
    await searchDestinations("a".repeat(5000));
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).textQuery).toHaveLength(
      100,
    );
  });

  it("serves the same text again from the cache, ignoring case and spaces", async () => {
    respond({
      places: [
        {
          id: "dest-1",
          displayName: { text: "Heidelberg" },
          location: { latitude: 49.3988, longitude: 8.6724 },
        },
      ],
    });
    const first = await searchDestinations("Heidelberg");
    const second = await searchDestinations("  heidelberg ");
    expect(second).toEqual(first);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("asks Google again after 5 minutes", async () => {
    respond({ places: [] });
    respond({ places: [] });
    await searchDestinations("Heidelberg");
    vi.setSystemTime(new Date("2026-06-14T09:36:00Z"));
    await searchDestinations("Heidelberg");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("makes no call for an empty query", async () => {
    expect(await searchDestinations("   ")).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("searchDestinations cache copies", () => {
  it("is not changed when a caller changes the list it got", async () => {
    respond({
      places: [
        {
          id: "dest-1",
          displayName: { text: "Heidelberg" },
          location: { latitude: 49.3988, longitude: 8.6724 },
        },
      ],
    });
    const first = await searchDestinations("Heidelberg");
    first.length = 0;
    const second = await searchDestinations("Heidelberg");
    expect(second).toHaveLength(1);
  });
});
