import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ApiClientError,
  acceptPlanB,
  createPlanB,
  createTrip,
  getTrip,
  getWeather,
  searchPlaces,
  updateTrip,
} from "./apiClient";

const fetchMock = vi.fn();
beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

const place = {
  name: "Heidelberg",
  placeId: "p1",
  location: { lat: 49.4, lng: 8.69 },
};
const tokens = { ownerToken: "A".repeat(43), shareToken: "B".repeat(43) };
const trip = {
  destination: place,
  startDate: "2030-06-14",
  endDate: "2030-06-16",
  group: { adults: 2, childrenAges: [5] },
  transport: "walking_public_transport" as const,
  autoDeleteAfterTrip: false,
  activities: [],
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status });
}

describe("searchPlaces", () => {
  it("calls /api/v1/places/search with the text encoded", async () => {
    fetchMock.mockResolvedValue(json({ places: [place] }));

    expect(await searchPlaces("Bad Homburg & Co")).toEqual([place]);
    expect(fetchMock.mock.calls[0][0]).toBe(
      "/api/v1/places/search?q=Bad%20Homburg%20%26%20Co",
    );
  });

  it("throws the server's message on an error answer", async () => {
    fetchMock.mockResolvedValue(
      json(
        {
          error: {
            code: "invalid_request",
            message: "Type at least 3 characters",
          },
        },
        400,
      ),
    );
    await expect(searchPlaces("He")).rejects.toMatchObject({
      message: "Type at least 3 characters",
      status: 400,
    });
  });

  it("throws a generic message when the answer has the wrong shape", async () => {
    fetchMock.mockResolvedValue(json({ places: [{ nope: 1 }] }));
    await expect(searchPlaces("Heidelberg")).rejects.toBeInstanceOf(
      ApiClientError,
    );
  });

  it("lets a cancel while the answer is being read through unchanged", async () => {
    const abort = new DOMException("aborted", "AbortError");
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: () => Promise.reject(abort),
    });
    await expect(searchPlaces("Heidelberg")).rejects.toBe(abort);

    fetchMock.mockResolvedValue({
      ok: false,
      status: 500,
      json: () => Promise.reject(abort),
    });
    await expect(searchPlaces("Heidelberg")).rejects.toBe(abort);
  });

  it("throws a connection message when the network fails", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
    await expect(searchPlaces("Heidelberg")).rejects.toMatchObject({
      message: expect.stringContaining("connection"),
    });
  });

  it("lets a cancelled search through unchanged", async () => {
    const abort = new DOMException("aborted", "AbortError");
    fetchMock.mockRejectedValue(abort);
    await expect(searchPlaces("Heidelberg")).rejects.toBe(abort);
  });
});

describe("createTrip", () => {
  it("posts the trip as JSON and returns the tokens", async () => {
    fetchMock.mockResolvedValue(json(tokens, 201));

    expect(await createTrip(trip)).toEqual(tokens);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/v1/trips");
    expect(init.method).toBe("POST");
    expect(init.headers).toEqual({ "Content-Type": "application/json" });
    expect(JSON.parse(init.body)).toMatchObject({ startDate: "2030-06-14" });
  });

  it("keeps the field messages of a 400", async () => {
    const issues = [
      { path: "group.adults", message: "At least 1 adult is needed" },
    ];
    fetchMock.mockResolvedValue(
      json(
        {
          error: {
            code: "invalid_request",
            message: issues[0].message,
            issues,
          },
        },
        400,
      ),
    );
    await expect(createTrip(trip)).rejects.toMatchObject({ issues });
  });
});

describe("updateTrip", () => {
  it("F1: sends PATCH with the trip as JSON and today in the query, and returns the saved trip", async () => {
    const saved = {
      trip,
      deleteAfter: "2030-09-16",
      shareToken: tokens.shareToken,
    };
    fetchMock.mockResolvedValue(json(saved));

    expect(await updateTrip(tokens.ownerToken, trip, "2030-06-15")).toEqual(
      saved,
    );
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`/api/v1/trips/${tokens.ownerToken}?today=2030-06-15`);
    expect(init.method).toBe("PATCH");
    expect(init.headers).toEqual({ "Content-Type": "application/json" });
    expect(JSON.parse(init.body)).toMatchObject({ startDate: "2030-06-14" });
  });

  it("F2: keeps the field messages of a 400, like createTrip", async () => {
    const issues = [
      {
        path: "activities.0.day",
        message: "Activities on past days can't be changed",
      },
    ];
    fetchMock.mockResolvedValue(
      json(
        {
          error: {
            code: "invalid_request",
            message: issues[0].message,
            issues,
          },
        },
        400,
      ),
    );
    await expect(
      updateTrip(tokens.ownerToken, trip, "2030-06-15"),
    ).rejects.toMatchObject({
      status: 400,
      issues,
    });
  });

  it("F2: no connection gives the offline message; a 404 stays an error", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
    await expect(
      updateTrip(tokens.ownerToken, trip, "2030-06-15"),
    ).rejects.toMatchObject({
      status: 0,
      message:
        "We couldn't reach the server. Check your connection and try again.",
    });
    fetchMock.mockResolvedValue(
      json({ error: { code: "not_found", message: "gone" } }, 404),
    );
    await expect(
      updateTrip(tokens.ownerToken, trip, "2030-06-15"),
    ).rejects.toBeInstanceOf(ApiClientError);
  });
});

describe("getTrip", () => {
  it("returns null for an unknown or deleted trip (404)", async () => {
    fetchMock.mockResolvedValue(
      json({ error: { code: "not_found", message: "gone" } }, 404),
    );
    expect(await getTrip(tokens.ownerToken)).toBeNull();
  });

  it("treats a 404 that is not the trip route's own answer as an error", async () => {
    fetchMock.mockResolvedValue(
      new Response("<html>Not found</html>", { status: 404 }),
    );
    await expect(getTrip(tokens.ownerToken)).rejects.toMatchObject({
      status: 404,
    });
  });

  it("treats a 500 that carries the not_found code as an error, not a missing trip", async () => {
    fetchMock.mockResolvedValue(
      json({ error: { code: "not_found", message: "gone" } }, 500),
    );
    await expect(getTrip(tokens.ownerToken)).rejects.toMatchObject({
      status: 500,
    });
  });

  it("returns the trip with its deletion date", async () => {
    fetchMock.mockResolvedValue(
      json({ trip, deleteAfter: "2030-09-16", shareToken: tokens.shareToken }),
    );
    const result = await getTrip(tokens.ownerToken);
    expect(result?.trip.destination.name).toBe("Heidelberg");
    expect(fetchMock.mock.calls[0][0]).toBe(
      `/api/v1/trips/${tokens.ownerToken}`,
    );
  });

  it("throws on a server error", async () => {
    fetchMock.mockResolvedValue(
      json({ error: { code: "server_error", message: "Oops" } }, 500),
    );
    await expect(getTrip(tokens.ownerToken)).rejects.toMatchObject({
      status: 500,
    });
  });
});

describe("getWeather", () => {
  const forecast = {
    status: "available",
    hourly: [
      {
        hour: "09:00",
        temperatureC: 18,
        precipitationProbability: 60,
        condition: "rain",
      },
    ],
    rainLikely: [{ name: "Zoo", time: "09:30" }],
  };

  it("returns the forecast and asks for the right path and date", async () => {
    fetchMock.mockResolvedValue(json(forecast));
    expect(await getWeather(tokens.ownerToken, "2030-06-14")).toEqual(forecast);
    expect(fetchMock.mock.calls[0][0]).toBe(
      `/api/v1/trips/${tokens.ownerToken}/weather?date=2030-06-14`,
    );
  });

  it("returns null for an unknown trip or a day outside the trip (404 not_found)", async () => {
    fetchMock.mockResolvedValue(
      json({ error: { code: "not_found", message: "gone" } }, 404),
    );
    expect(await getWeather(tokens.ownerToken, "2030-06-14")).toBeNull();
  });

  it("treats a 404 that is not our own answer as an error", async () => {
    fetchMock.mockResolvedValue(new Response("<html></html>", { status: 404 }));
    await expect(
      getWeather(tokens.ownerToken, "2030-06-14"),
    ).rejects.toMatchObject({ status: 404 });
  });

  it("throws a friendly error on a server error", async () => {
    fetchMock.mockResolvedValue(
      json({ error: { code: "server_error", message: "Oops" } }, 500),
    );
    await expect(
      getWeather(tokens.ownerToken, "2030-06-14"),
    ).rejects.toBeInstanceOf(ApiClientError);
  });

  it("throws when the answer has the wrong shape", async () => {
    fetchMock.mockResolvedValue(json({ status: "available" }));
    await expect(
      getWeather(tokens.ownerToken, "2030-06-14"),
    ).rejects.toBeInstanceOf(ApiClientError);
  });
});

describe("createPlanB", () => {
  const request = {
    disruption: { type: "rain" as const },
    location: { lat: 49.4, lng: 8.69 },
    now: { day: "2030-06-14", time: "09:00" },
  };
  const answer = {
    requestId: "3f1c2a52-8d0e-4f6b-9a5e-0d6d7c0b1a11",
    affectedActivity: null,
    options: [],
    refreshCount: 0,
  };

  it("posts the request as JSON to the trip's plan-b path and returns the checked response", async () => {
    fetchMock.mockResolvedValue(json(answer));

    expect(await createPlanB(tokens.ownerToken, request)).toEqual(answer);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`/api/v1/trips/${tokens.ownerToken}/plan-b`);
    expect(init.method).toBe("POST");
    expect(init.headers).toEqual({ "Content-Type": "application/json" });
    expect(JSON.parse(init.body)).toEqual(request);
  });

  it("keeps the server's error code and message for outside_trip_dates and refresh_limit_reached", async () => {
    for (const code of ["outside_trip_dates", "refresh_limit_reached"]) {
      fetchMock.mockResolvedValue(
        json({ error: { code, message: `Message for ${code}` } }, 400),
      );
      await expect(
        createPlanB(tokens.ownerToken, request),
      ).rejects.toMatchObject({
        code,
        status: 400,
        message: `Message for ${code}`,
      });
    }
  });

  it("says the user is offline when the request cannot be sent", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
    await expect(createPlanB(tokens.ownerToken, request)).rejects.toMatchObject(
      {
        status: 0,
      },
    );
  });

  it("gives a generic message when the answer does not fit the schema", async () => {
    fetchMock.mockResolvedValue(json({ requestId: "nope" }));
    await expect(
      createPlanB(tokens.ownerToken, request),
    ).rejects.toBeInstanceOf(ApiClientError);
  });
});

describe("acceptPlanB", () => {
  const requestId = "7f3e0a52-1c1d-4f55-8b0a-7c8f4a1d2e33";
  const body = {
    optionId: "0b6f6c3e-7a35-4c21-9d0e-3f1b9a3a2f11",
    now: { day: "2030-06-14", time: "10:30" },
    affectedActivityId: null,
  };
  const activity = {
    day: "2030-06-14",
    time: "10:30",
    name: "Technik Museum",
    type: "indoor",
    isPlanB: true,
  };

  it("posts to the accept path with the token in the Authorization header only", async () => {
    fetchMock.mockResolvedValue(json({ activity }));
    const result = await acceptPlanB(tokens.ownerToken, requestId, body);
    expect(result.activity.isPlanB).toBe(true);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`/api/v1/plan-b/${requestId}/accept`);
    expect(String(url)).not.toContain(tokens.ownerToken);
    expect(init.method).toBe("POST");
    expect(init.headers.Authorization).toBe(`Bearer ${tokens.ownerToken}`);
    expect(JSON.parse(init.body)).toEqual(body);
    expect(String(init.body)).not.toContain(tokens.ownerToken);
  });

  it.each([
    [404, "not_found"],
    [400, "outside_trip_dates"],
    [400, "invalid_request"],
  ] as const)(
    "throws an ApiClientError with code for %s %s",
    async (status, code) => {
      fetchMock.mockResolvedValue(
        json({ error: { code, message: "Nope" } }, status),
      );
      await expect(
        acceptPlanB(tokens.ownerToken, requestId, body),
      ).rejects.toMatchObject({ status, code, message: "Nope" });
    },
  );

  it("gives a clear message when the connection fails", async () => {
    fetchMock.mockRejectedValue(new TypeError("offline"));
    await expect(
      acceptPlanB(tokens.ownerToken, requestId, body),
    ).rejects.toBeInstanceOf(ApiClientError);
  });
});
