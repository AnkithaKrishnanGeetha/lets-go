import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { log } from "./log";
import { withRequestId } from "./requestContext";

let lines: string[];

beforeEach(() => {
  lines = [];
  vi.spyOn(console, "log").mockImplementation(
    (l: string) => void lines.push(l),
  );
  vi.spyOn(console, "warn").mockImplementation(
    (l: string) => void lines.push(l),
  );
  vi.spyOn(console, "error").mockImplementation(
    (l: string) => void lines.push(l),
  );
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe("log", () => {
  it("writes one JSON line with time, level, event and the given fields", () => {
    log("info", "places.search", { provider: "google", count: 4, ok: true });
    expect(lines).toHaveLength(1);
    const entry = JSON.parse(lines[0]);
    expect(entry).toMatchObject({
      level: "info",
      event: "places.search",
      provider: "google",
      count: 4,
      ok: true,
    });
    expect(typeof entry.time).toBe("string");
  });

  it("drops fields that are not on the allow-list (key, coordinates, names, text)", () => {
    log("info", "x", {
      count: 1,
      apiKey: "SECRET",
      lat: 49.4,
      lng: 8.7,
      placeName: "Café Rossi",
      text: "my child is sick",
    } as never);
    const entry = JSON.parse(lines[0]);
    expect(entry.count).toBe(1);
    for (const forbidden of ["apiKey", "lat", "lng", "placeName", "text"]) {
      expect(entry).not.toHaveProperty(forbidden);
    }
    expect(lines[0]).not.toContain("SECRET");
    expect(lines[0]).not.toContain("Rossi");
  });

  it("cuts long text to 64 characters and replaces an errorCode that is not a code", () => {
    log("info", "x", { operation: "o".repeat(500) });
    log("error", "x", { errorCode: "Berlin Zoo 52.5,13.3" });
    log("error", "x", { errorCode: "google_places_http_403" });
    const entries = lines.map((l) => JSON.parse(l));
    expect(entries[0].operation).toHaveLength(64);
    expect(entries[1].errorCode).toBe("invalid_code");
    expect(entries[2].errorCode).toBe("google_places_http_403");
    expect(lines[1]).not.toContain("Zoo");
  });

  it("only lets known error codes through: google_*, weather_*, Node codes, standard class names, the two database CA codes, TLS certificate codes, SQLSTATE", () => {
    for (const code of [
      "Hotel-Adler_Heidelberg",
      "John_Smith_phone_0151",
      "google-places",
      "database_ca_other",
      "HOTEL",
      "CERT_OTHER_THING",
    ]) {
      log("error", "x", { errorCode: code });
    }
    for (const code of [
      "google_timeout",
      "weather_timeout",
      "ECONNRESET",
      "TypeError",
      "TimeoutError",
      "database_ca_missing",
      "database_ca_invalid",
      "SELF_SIGNED_CERT_IN_CHAIN",
      "UNABLE_TO_VERIFY_LEAF_SIGNATURE",
      "UNABLE_TO_GET_ISSUER_CERT_LOCALLY",
      "DEPTH_ZERO_SELF_SIGNED_CERT",
      "CERT_HAS_EXPIRED",
      "ERR_TLS_CERT_ALTNAME_INVALID",
      "23505",
      "28P01",
    ]) {
      log("error", "x", { errorCode: code });
    }
    const codes = lines.map((l) => JSON.parse(l).errorCode);
    expect(codes).toEqual([
      "invalid_code",
      "invalid_code",
      "invalid_code",
      "invalid_code",
      "invalid_code",
      "invalid_code",
      "google_timeout",
      "weather_timeout",
      "ECONNRESET",
      "TypeError",
      "TimeoutError",
      "database_ca_missing",
      "database_ca_invalid",
      "SELF_SIGNED_CERT_IN_CHAIN",
      "UNABLE_TO_VERIFY_LEAF_SIGNATURE",
      "UNABLE_TO_GET_ISSUER_CERT_LOCALLY",
      "DEPTH_ZERO_SELF_SIGNED_CERT",
      "CERT_HAS_EXPIRED",
      "ERR_TLS_CERT_ALTNAME_INVALID",
      "23505",
      "28P01",
    ]);
  });

  it("hides debug lines by default and shows them with LOG_LEVEL=debug", () => {
    log("debug", "enter");
    expect(lines).toHaveLength(0);
    vi.stubEnv("LOG_LEVEL", "debug");
    log("debug", "enter");
    expect(lines).toHaveLength(1);
  });

  it("always writes error lines, whatever LOG_LEVEL is", () => {
    vi.stubEnv("LOG_LEVEL", "error");
    log("info", "hidden");
    log("error", "shown");
    expect(lines.map((l) => JSON.parse(l).event)).toEqual(["shown"]);
    vi.stubEnv("LOG_LEVEL", "nonsense");
    log("info", "default-level");
    expect(lines).toHaveLength(2);
  });

  it("adds the request ID of the current request automatically", () => {
    withRequestId("req-1", () => log("info", "inside"));
    log("info", "outside");
    expect(JSON.parse(lines[0]).requestId).toBe("req-1");
    expect(JSON.parse(lines[1])).not.toHaveProperty("requestId");
  });
});
