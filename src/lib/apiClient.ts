import type { z } from "zod";
import { apiErrorSchema } from "@/shared/apiError";
import {
  searchPlacesResponseSchema,
  type SearchPlacesResponse,
} from "@/shared/placesApi";
import {
  acceptPlanBResponseSchema,
  planBResponseSchema,
  type AcceptPlanBRequest,
  type AcceptPlanBResponse,
  type PlanBRequest,
  type PlanBResponse,
} from "@/shared/planBApi";
import { systemStatusSchema, type SystemStatus } from "@/shared/systemApi";
import type { Trip } from "@/shared/trip";
import {
  createTripResponseSchema,
  getTripResponseSchema,
  type CreateTripResponse,
  type GetTripResponse,
} from "@/shared/tripApi";
import {
  getWeatherResponseSchema,
  type GetWeatherResponse,
} from "@/shared/weatherApi";

// The only place the frontend calls the backend (CLAUDE.md §2.3). Same domain, so no env variable.
const BASE_PATH = "/api/v1";

const GENERIC_MESSAGE = "Something went wrong. Please try again.";
const OFFLINE_MESSAGE =
  "We couldn't reach the server. Check your connection and try again.";

/** An error with a message that is safe to show to the user. */
export class ApiClientError extends Error {
  readonly status: number;
  /** The server's error code, when it sent one (for example "not_found"). */
  readonly code: string | undefined;
  /** One message per wrong field, when the server sent them (path like "group.adults"). */
  readonly issues: { path: string; message: string }[];
  constructor(
    message: string,
    status: number,
    issues: { path: string; message: string }[] = [],
    code?: string,
  ) {
    super(message);
    this.code = code;
    this.name = "ApiClientError";
    this.status = status;
    this.issues = issues;
  }
}

// A cancelled search (the user kept typing) is not a failure; callers ignore it.
function isAbort(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

async function errorFrom(response: Response): Promise<ApiClientError> {
  try {
    const parsed = apiErrorSchema.safeParse(await response.json());
    if (parsed.success) {
      const { message, issues, code } = parsed.data.error;
      return new ApiClientError(message, response.status, issues ?? [], code);
    }
  } catch (error) {
    if (isAbort(error)) throw error;
    // Not JSON: fall through to the generic message.
  }
  return new ApiClientError(GENERIC_MESSAGE, response.status);
}

async function send(path: string, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(`${BASE_PATH}${path}`, init);
  } catch (error) {
    if (isAbort(error)) throw error;
    throw new ApiClientError(OFFLINE_MESSAGE, 0);
  }
}

async function readJson<T>(
  response: Response,
  schema: z.ZodType<T>,
): Promise<T> {
  if (!response.ok) throw await errorFrom(response);
  try {
    return schema.parse(await response.json());
  } catch (error) {
    if (isAbort(error)) throw error;
    throw new ApiClientError(GENERIC_MESSAGE, response.status);
  }
}

/** Destination and activity place suggestions for the typed text. */
export async function searchPlaces(
  text: string,
  signal?: AbortSignal,
): Promise<SearchPlacesResponse["places"]> {
  const response = await send(`/places/search?q=${encodeURIComponent(text)}`, {
    signal,
  });
  return (await readJson(response, searchPlacesResponseSchema)).places;
}

/** Saves a trip; the two tokens come back once. */
export async function createTrip(trip: Trip): Promise<CreateTripResponse> {
  const response = await send("/trips", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(trip),
  });
  return readJson(response, createTripResponseSchema);
}

/** The trip for an owner token, or null when it doesn't exist (or was deleted). */
export async function getTrip(
  ownerToken: string,
  signal?: AbortSignal,
): Promise<GetTripResponse | null> {
  const response = await send(`/trips/${encodeURIComponent(ownerToken)}`, {
    signal,
  });
  if (!response.ok) {
    const error = await errorFrom(response);
    // Only the trip route's own 404 with code "not_found" means "no such trip"; anything else
    // (a wrong path, a platform page, a 500 that happens to carry the code) stays a visible error.
    if (response.status === 404 && error.code === "not_found") return null;
    throw error;
  }
  return readJson(response, getTripResponseSchema);
}

/**
 * Saves an edited trip (REQ-1.6) and returns it as saved, with every activity's id. `today` is
 * the device's date: the server refuses changes to days before it. Errors are thrown like
 * createTrip's (field messages kept on a 400), so the form shows them the same way; a 404 means
 * the trip was deleted meanwhile.
 */
export async function updateTrip(
  ownerToken: string,
  trip: Trip,
  today: string,
): Promise<GetTripResponse> {
  const response = await send(
    `/trips/${encodeURIComponent(ownerToken)}?today=${encodeURIComponent(today)}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(trip),
    },
  );
  return readJson(response, getTripResponseSchema);
}

/**
 * The hourly forecast and "Rain likely" flags for one day of a trip, or null when the trip or
 * the day doesn't exist. A weather failure is not an error here: it comes back as status "unavailable".
 */
export async function getWeather(
  token: string,
  date: string,
  signal?: AbortSignal,
): Promise<GetWeatherResponse | null> {
  const response = await send(
    `/trips/${encodeURIComponent(token)}/weather?date=${encodeURIComponent(date)}`,
    { signal },
  );
  if (!response.ok) {
    const error = await errorFrom(response);
    if (response.status === 404 && error.code === "not_found") return null;
    throw error;
  }
  return readJson(response, getWeatherResponseSchema);
}

/**
 * One Plan B request: the checked options for the situation (REQ-2.1 to 2.5). The server refuses
 * a day that is not a trip day (code "outside_trip_dates"), a 4th refresh ("refresh_limit_reached")
 * and too many requests for the trip (status 429, code "rate_limited", follow-up F5); all arrive as an
 * ApiClientError with that `code` and a message that is safe to show.
 */
export async function createPlanB(
  ownerToken: string,
  request: PlanBRequest,
  signal?: AbortSignal,
): Promise<PlanBResponse> {
  const response = await send(
    `/trips/${encodeURIComponent(ownerToken)}/plan-b`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request),
      signal,
    },
  );
  return readJson(response, planBResponseSchema);
}

/**
 * Accepts one option of a Plan B request (REQ-2.6): the plan is updated on the server. The owner
 * token goes in the Authorization header so it never appears in a URL or a server log. Problems
 * arrive as an ApiClientError with a `code`: "outside_trip_dates", "invalid_request" (the
 * request or option is not this trip's) or "not_found" (the trip no longer exists). Choosing again
 * in the same Plan B session changes the earlier choice; the same option again changes nothing.
 */
export async function acceptPlanB(
  ownerToken: string,
  requestId: string,
  request: AcceptPlanBRequest,
  signal?: AbortSignal,
): Promise<AcceptPlanBResponse> {
  const response = await send(
    `/plan-b/${encodeURIComponent(requestId)}/accept`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${ownerToken}`,
      },
      body: JSON.stringify(request),
      signal,
    },
  );
  return readJson(response, acceptPlanBResponseSchema);
}

/**
 * The system dashboard figures (REQ-5.2). The owner key goes in the Authorization header, never in
 * the URL. A wrong key (or a server where the dashboard is off) arrives as an ApiClientError with
 * status 404.
 */
export async function getSystemStatus(
  ownerKey: string,
  signal?: AbortSignal,
): Promise<SystemStatus> {
  const response = await send("/admin/system", {
    headers: { Authorization: `Bearer ${ownerKey}` },
    signal,
  });
  return readJson(response, systemStatusSchema);
}
