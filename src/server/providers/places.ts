import "server-only";
import { z } from "zod";
import { log } from "@/server/logging/log";
import { traced } from "@/server/logging/traced";
import { candidateSchema, type Candidate } from "@/shared/candidate";
import { dayNumber, type LatLng } from "@/shared/common";
import type { destinationSchema } from "@/shared/trip";
import { getGoogleApiKey } from "./googleConfig";
import { fetchGoogle, readGoogleJson } from "./googleFetch";
import { openingHoursForDay } from "./openingHours";
import { isAreaRecord } from "./areaRecord";
import {
  clearDestinationCache,
  getCachedDestinations,
  storeDestinations,
} from "./destinationCache";
import { FALLBACK_CATEGORY, categoryFromGoogle } from "./placeTypes";
import { ProviderError } from "./providerError";

const BASE_URL = "https://places.googleapis.com/v1";
// Only the fields we need (build rules §9.2): fewer fields can mean a cheaper tier.
const NEARBY_FIELD_MASK =
  "places.id,places.displayName,places.primaryType,places.types,places.location,places.businessStatus,places.regularOpeningHours,places.currentOpeningHours,places.utcOffsetMinutes,places.addressComponents";
const DESTINATION_FIELD_MASK = "places.id,places.displayName,places.location";
const RESULTS_PER_SEARCH = 10;
// Longest destination search text sent to Google.
const MAX_QUERY_LENGTH = 100;
const CACHE_MS = 5 * 60 * 1000;

export type Destination = z.infer<typeof destinationSchema>;

// Google's data is untrusted: every value is bounded, and one bad place never ruins the list.
const pointSchema = z.object({
  day: z.number().int().min(0).max(6),
  hour: z.number().int().min(0).max(24),
  minute: z.number().int().min(0).max(59),
  date: z
    .object({
      year: z.number().int().min(1000).max(9999),
      month: z.number().int().min(1).max(12),
      day: z.number().int().min(1).max(31),
    })
    .refine(
      ({ year, month, day }) =>
        !Number.isNaN(
          dayNumber(
            `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
          ),
        ),
    )
    .optional(),
});
const openingHoursSchema = z.object({
  periods: z
    .array(
      z.object({
        open: pointSchema.optional(),
        close: pointSchema.optional(),
      }),
    )
    .max(50)
    .optional(),
});
const googlePlaceSchema = z.object({
  id: z.string().min(1).max(300),
  displayName: z.object({ text: z.string().min(1).max(200) }),
  primaryType: z.string().max(100).optional(),
  types: z.array(z.string().max(100)).max(100).optional(),
  addressComponents: z
    .array(
      z.object({
        // Google sometimes leaves a field out (seen in real data: a component without `types`).
        longText: z.string().max(200).default(""),
        shortText: z.string().max(200).optional(),
        types: z.array(z.string().max(60)).max(20).default([]),
      }),
    )
    .max(30)
    .optional(),
  location: z.object({
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
  }),
  businessStatus: z.string().max(40).optional(),
  regularOpeningHours: openingHoursSchema.optional(),
  currentOpeningHours: openingHoursSchema.optional(),
  utcOffsetMinutes: z.number().int().min(-840).max(840).optional(),
});
type GooglePlace = z.infer<typeof googlePlaceSchema>;

const placesResponseSchema = z.object({
  places: z.array(z.unknown()).max(100).default([]),
});

/** The valid places of a Google answer. Bad places are skipped; a wrong overall shape is an error. */
function parseGooglePlaces(json: unknown): GooglePlace[] {
  const parsed = placesResponseSchema.safeParse(json);
  if (!parsed.success) {
    throw new ProviderError(
      "google_places_bad_response",
      "Google Places returned an unexpected answer",
    );
  }
  const valid: GooglePlace[] = [];
  let skipped = 0;
  for (const raw of parsed.data.places) {
    const place = googlePlaceSchema.safeParse(raw);
    if (place.success) valid.push(place.data);
    else skipped++;
  }
  if (skipped > 0) {
    log("warn", "places.skipped", {
      provider: "google_places",
      count: skipped,
    });
  }
  return valid;
}

async function postToGoogle(
  path: string,
  fieldMask: string,
  body: unknown,
  operation: string,
): Promise<unknown> {
  const started = Date.now();
  // The key travels in a header, never in the URL, so it can't end up in a log line or a referrer.
  const response = await fetchGoogle(`${BASE_URL}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": getGoogleApiKey(),
      "X-Goog-FieldMask": fieldMask,
    },
    body: JSON.stringify(body),
  });
  log(response.ok ? "info" : "warn", operation, {
    provider: "google_places",
    operation,
    status: response.status,
    ok: response.ok,
    durationMs: Date.now() - started,
  });
  if (!response.ok) {
    throw new ProviderError(
      `google_places_http_${response.status}`,
      `Google Places answered with status ${response.status}`,
    );
  }
  return readGoogleJson(response, "google_places_bad_response");
}

// Raw Google places by search, kept briefly (build rules §9.3). Opening hours are mapped after the cache.
type NearbyResult = { at: number; places: GooglePlace[] };
const cache = new Map<string, NearbyResult>();

const MAX_CACHE_ENTRIES = 500;

function storeInCache(key: string, places: GooglePlace[]) {
  const now = Date.now();
  for (const [oldKey, entry] of cache) {
    if (now - entry.at >= CACHE_MS) cache.delete(oldKey);
  }
  // Still full: drop the oldest entries (a Map keeps insertion order).
  while (cache.size >= MAX_CACHE_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (oldest === undefined) break;
    cache.delete(oldest);
  }
  const entry = { at: now, places };
  cache.set(key, entry);
  return entry;
}

export function clearPlacesCache() {
  cache.clear();
  clearDestinationCache();
}

async function fetchNearby(
  center: LatLng,
  googleType: string,
  radiusMeters: number,
): Promise<NearbyResult> {
  const key = `${center.lat.toFixed(3)},${center.lng.toFixed(3)}|${googleType}|${radiusMeters}`;
  const cached = cache.get(key);
  if (cached && Date.now() - cached.at < CACHE_MS) {
    log("info", "places.search", {
      provider: "google_places",
      operation: "places.search",
      cacheHit: true,
      count: cached.places.length,
    });
    return cached;
  }
  const json = await postToGoogle(
    "/places:searchNearby",
    NEARBY_FIELD_MASK,
    {
      includedTypes: [googleType],
      maxResultCount: RESULTS_PER_SEARCH,
      locationRestriction: {
        circle: {
          center: { latitude: center.lat, longitude: center.lng },
          radius: radiusMeters,
        },
      },
    },
    "places.search",
  );
  const places = parseGooglePlaces(json);
  return storeInCache(key, places);
}

export type PlaceSearchInput = {
  center: LatLng;
  /** Google place types, e.g. "museum". One search per type. */
  googleType: string;
  radiusMeters: number;
  /** The situation's local day and time, used to pick today's opening hours. */
  now: { day: string; time: string };
};

/**
 * Places of one Google type near a point, as candidates.
 * Places closed all day are left out. Unknown hours give `openingHoursToday: null`.
 */
export const searchPlaces = traced(
  "providers/places.ts",
  "searchPlaces",
  async (input: PlaceSearchInput): Promise<Candidate[]> => {
    const { places, at } = await fetchNearby(
      input.center,
      input.googleType,
      input.radiusMeters,
    );
    const candidates: Candidate[] = [];
    for (const place of places) {
      // Closed for good or for now (Google only says OPERATIONAL for places open for business).
      if (place.businessStatus && place.businessStatus !== "OPERATIONAL")
        continue;
      let periods = place.regularOpeningHours?.periods;
      if (place.currentOpeningHours) {
        if (place.utcOffsetMinutes === undefined) {
          // Without the local date we cannot establish the current schedule's seven-day coverage.
          periods = undefined;
        } else {
          const localDay = new Date(at + place.utcOffsetMinutes * 60_000)
            .toISOString()
            .slice(0, 10);
          const daysAhead = dayNumber(input.now.day) - dayNumber(localDay);
          if (daysAhead >= 0 && daysAhead < 7) {
            periods = place.currentOpeningHours.periods;
          }
        }
      }
      const hours = openingHoursForDay(periods, input.now.day, input.now.time);
      if (hours === "closed") continue;
      // A place called just "Heidelberg" is the town, not a destination (decision log #25).
      if (isAreaRecord(place.displayName.text, place.addressComponents))
        continue;
      const category = categoryFromGoogle(place.primaryType, place.types);
      // Unknown hours alone are fine (shown with a warning, REQ-2.4). Unknown hours AND no known
      // category is too little to trust: left out for now (decision log #25).
      if (hours === null && category === FALLBACK_CATEGORY) continue;
      const candidate = candidateSchema.safeParse({
        placeId: place.id,
        name: place.displayName.text,
        category,
        location: {
          lat: place.location.latitude,
          lng: place.location.longitude,
        },
        openingHoursToday: hours,
      });
      if (candidate.success) candidates.push(candidate.data);
    }
    return candidates;
  },
);

/**
 * Destination search for the trip form: a text in, up to 5 places out
 * ({ name, placeId, location }, the shape of the trip's destination).
 * Uses Text Search (New), which returns the location in the same call.
 */
export const searchDestinations = traced(
  "providers/places.ts",
  "searchDestinations",
  async (query: string): Promise<Destination[]> => {
    const text = query.trim().slice(0, MAX_QUERY_LENGTH);
    if (text.length === 0) return [];
    const cached = getCachedDestinations(text);
    if (cached) {
      log("info", "places.destination", {
        provider: "google_places",
        operation: "places.destination",
        cacheHit: true,
        count: cached.length,
      });
      return cached;
    }
    const json = await postToGoogle(
      "/places:searchText",
      DESTINATION_FIELD_MASK,
      { textQuery: text, pageSize: 5 },
      "places.destination",
    );
    const destinations = parseGooglePlaces(json).map((place) => ({
      name: place.displayName.text,
      placeId: place.id,
      location: { lat: place.location.latitude, lng: place.location.longitude },
    }));
    storeDestinations(text, destinations);
    return destinations;
  },
);
