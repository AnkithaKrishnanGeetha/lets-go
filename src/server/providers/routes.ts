import "server-only";
import { z } from "zod";
import { log } from "@/server/logging/log";
import { traced } from "@/server/logging/traced";
import type { Candidate } from "@/shared/candidate";
import type { LatLng, Transport } from "@/shared/common";
import { getGoogleApiKey } from "./googleConfig";
import { fetchGoogle, readGoogleJson } from "./googleFetch";
import { ProviderError } from "./providerError";

const URL =
  "https://routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix";
const FIELD_MASK = "originIndex,destinationIndex,duration,condition";
// Google allows 625 route elements per call; one origin means at most this many candidates.
const MAX_DESTINATIONS = 100;

/**
 * MVP: travellers on foot or by public transport are routed on foot (user decision, task 4).
 * Public transport comes later; the UI tells travellers that times are walking times.
 */
const TRAVEL_MODE: Record<Transport, "WALK" | "DRIVE"> = {
  walking_public_transport: "WALK",
  car: "DRIVE",
};

const matrixSchema = z.array(z.unknown());
// One element of the matrix. A bad element is skipped, it doesn't fail the whole answer.
const elementSchema = z.object({
  // Google leaves out fields whose value is 0, so a missing index means 0.
  destinationIndex: z.number().int().min(0).optional(),
  duration: z.string().optional(),
  condition: z.string().optional(),
});

function waypoint(point: LatLng) {
  return {
    waypoint: {
      location: { latLng: { latitude: point.lat, longitude: point.lng } },
    },
  };
}

/**
 * Travel time in whole minutes from one origin to all candidates, in ONE route matrix call.
 * A candidate without a route is missing from the result.
 */
export const getTravelMinutes = traced(
  "providers/routes.ts",
  "getTravelMinutes",
  async (
    origin: LatLng,
    candidates: Candidate[],
    transport: Transport,
  ): Promise<Map<string, number>> => {
    const result = new Map<string, number>();
    if (candidates.length === 0) return result;
    const asked = candidates.slice(0, MAX_DESTINATIONS);
    if (candidates.length > asked.length) {
      log("warn", "routes.truncated", {
        provider: "google_routes",
        count: candidates.length - asked.length,
      });
    }

    const started = Date.now();
    const response = await fetchGoogle(URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": getGoogleApiKey(),
        "X-Goog-FieldMask": FIELD_MASK,
      },
      body: JSON.stringify({
        origins: [waypoint(origin)],
        destinations: asked.map((c) => waypoint(c.location)),
        travelMode: TRAVEL_MODE[transport],
      }),
    });
    log(response.ok ? "info" : "warn", "routes.matrix", {
      provider: "google_routes",
      operation: "routes.matrix",
      status: response.status,
      ok: response.ok,
      matrixCalls: 1,
      count: asked.length,
      transport,
      durationMs: Date.now() - started,
    });
    if (!response.ok) {
      throw new ProviderError(
        `google_routes_http_${response.status}`,
        `Google Routes answered with status ${response.status}`,
      );
    }
    const parsed = matrixSchema.safeParse(
      await readGoogleJson(response, "google_routes_bad_response"),
    );
    if (!parsed.success) {
      throw new ProviderError(
        "google_routes_bad_response",
        "Google Routes returned an unexpected answer",
      );
    }
    for (const raw of parsed.data) {
      const checked = elementSchema.safeParse(raw);
      if (!checked.success) continue;
      const element = checked.data;
      if (element.condition !== "ROUTE_EXISTS") continue;
      if (!element.duration) continue;
      const seconds = /^(\d+(?:\.\d+)?)s$/.exec(element.duration);
      const candidate = asked[element.destinationIndex ?? 0];
      if (!seconds || !candidate) continue;
      result.set(candidate.placeId, Number(seconds[1]) / 60);
    }
    return result;
  },
);
