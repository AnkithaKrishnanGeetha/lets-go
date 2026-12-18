import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Candidate } from "@/shared/candidate";
import { getTravelMinutes } from "./routes";

const fetchMock = vi.fn();
const origin = { lat: 49.4077, lng: 8.6908 };
const candidate = (placeId: string, lat: number): Candidate => ({
  placeId,
  name: placeId,
  category: "museum",
  location: { lat, lng: 8.69 },
  openingHoursToday: null,
});
const candidates = [
  candidate("a", 49.41),
  candidate("b", 49.42),
  candidate("c", 49.43),
];

function respond(body: unknown, status = 200) {
  fetchMock.mockResolvedValueOnce(
    new Response(JSON.stringify(body), { status }),
  );
}

let logged: string[];
beforeEach(() => {
  fetchMock.mockReset();
  logged = [];
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("GOOGLE_MAPS_API_KEY", "test-key");
  for (const method of ["log", "warn", "error"] as const) {
    vi.spyOn(console, method).mockImplementation(
      (l: string) => void logged.push(l),
    );
  }
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("getTravelMinutes", () => {
  it("makes ONE call for many candidates with the right mode, mask and key header", async () => {
    respond([]);
    await getTravelMinutes(origin, candidates, "walking_public_transport");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).not.toContain("test-key");
    expect(init.headers["X-Goog-Api-Key"]).toBe("test-key");
    expect(init.headers["X-Goog-FieldMask"]).toBe(
      "originIndex,destinationIndex,duration,condition",
    );
    const body = JSON.parse(init.body);
    expect(body.origins).toHaveLength(1);
    expect(body.destinations).toHaveLength(3);
    expect(body.travelMode).toBe("WALK");
  });

  it("uses DRIVE for car", async () => {
    respond([]);
    await getTravelMinutes(origin, candidates, "car");
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).travelMode).toBe(
      "DRIVE",
    );
  });

  it("turns durations into minutes and leaves out candidates without a route", async () => {
    respond([
      { destinationIndex: 0, duration: "754s", condition: "ROUTE_EXISTS" },
      { destinationIndex: 1, condition: "ROUTE_NOT_FOUND" },
      { destinationIndex: 2, duration: "60s", condition: "ROUTE_EXISTS" },
    ]);
    const result = await getTravelMinutes(origin, candidates, "car");
    expect(result.get("a")).toBeCloseTo(754 / 60);
    expect(result.has("b")).toBe(false);
    expect(result.get("c")).toBe(1);
  });

  it("treats a missing destinationIndex as 0 (Google leaves out zero values)", async () => {
    respond([
      { originIndex: 0, duration: "600s", condition: "ROUTE_EXISTS" },
      { destinationIndex: 1, duration: "300s", condition: "ROUTE_EXISTS" },
    ]);
    const result = await getTravelMinutes(origin, candidates, "car");
    expect(result.get("a")).toBe(10);
    expect(result.get("b")).toBe(5);
  });

  it("gives a clear timeout error and passes a timeout signal to fetch", async () => {
    fetchMock.mockRejectedValueOnce(
      new DOMException("timed out", "TimeoutError"),
    );
    await expect(
      getTravelMinutes(origin, candidates, "car"),
    ).rejects.toMatchObject({ code: "google_timeout" });
    respond([]);
    await getTravelMinutes(origin, candidates, "car");
    expect(fetchMock.mock.calls[1][1].signal).toBeInstanceOf(AbortSignal);
  });

  it("skips one malformed matrix element and keeps the others", async () => {
    respond([
      { destinationIndex: 1.5, duration: "60s", condition: "ROUTE_EXISTS" },
      { destinationIndex: 0, duration: 300, condition: "ROUTE_EXISTS" },
      { destinationIndex: 2, duration: "120s", condition: "ROUTE_EXISTS" },
    ]);
    const result = await getTravelMinutes(origin, candidates, "car");
    expect([...result.keys()]).toEqual(["c"]);
  });

  it("a 200 answer that is not JSON, or times out while being read, becomes a ProviderError", async () => {
    fetchMock.mockResolvedValueOnce(new Response("<html>oops</html>"));
    await expect(
      getTravelMinutes(origin, candidates, "car"),
    ).rejects.toMatchObject({
      code: "google_routes_bad_response",
    });
    const slowBody = new Response("{}");
    vi.spyOn(slowBody, "json").mockRejectedValueOnce(
      new DOMException("timed out", "TimeoutError"),
    );
    fetchMock.mockResolvedValueOnce(slowBody);
    await expect(
      getTravelMinutes(origin, candidates, "car"),
    ).rejects.toMatchObject({
      code: "google_timeout",
    });
  });

  it("logs a warning with the count when more than 100 candidates are given, and asks for only 100", async () => {
    respond([]);
    const many = Array.from({ length: 105 }, (_, i) =>
      candidate(`p${i}`, 49.4),
    );
    await getTravelMinutes(origin, many, "car");
    expect(
      JSON.parse(fetchMock.mock.calls[0][1].body).destinations,
    ).toHaveLength(100);
    const warning = logged
      .map((l) => JSON.parse(l))
      .find((e) => e.event === "routes.truncated");
    expect(warning).toMatchObject({ level: "warn", count: 5 });
  });

  it("makes no call for an empty candidate list", async () => {
    const result = await getTravelMinutes(origin, [], "car");
    expect(result.size).toBe(0);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("throws a clear error on a Google error and never logs the key or coordinates", async () => {
    respond({ error: "x" }, 500);
    await expect(
      getTravelMinutes(origin, candidates, "car"),
    ).rejects.toMatchObject({
      code: "google_routes_http_500",
    });
    const text = logged.join("\n");
    expect(text).not.toContain("test-key");
    expect(text).not.toContain("49.4");
    expect(text).toContain('"event":"routes.matrix"');
    expect(text).toContain('"matrixCalls":1');
    expect(text).toContain('"file":"providers/routes.ts"');
  });

  it("rejects a malformed answer", async () => {
    respond({ not: "an array" });
    await expect(
      getTravelMinutes(origin, candidates, "car"),
    ).rejects.toMatchObject({
      code: "google_routes_bad_response",
    });
  });
});
