import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { callerKey } from "./callerKey";

const SECRET = "rate-limit-test-secret-" + "x".repeat(32);
const from = (forwarded?: string) =>
  new Headers(forwarded === undefined ? {} : { "x-forwarded-for": forwarded });

describe("callerKey", () => {
  beforeEach(() => vi.stubEnv("RATE_LIMIT_SECRET", SECRET));
  afterEach(() => vi.unstubAllEnvs());

  it("uses the first entry of x-forwarded-for, trimmed, and ignores the rest", () => {
    expect(callerKey(from("  203.0.113.7 , 10.0.0.1, 10.0.0.2"))).toBe(
      callerKey(from("203.0.113.7")),
    );
  });

  it("gives the same key for the same IP and different keys for different IPs", () => {
    expect(callerKey(from("203.0.113.7"))).toBe(callerKey(from("203.0.113.7")));
    expect(callerKey(from("203.0.113.7"))).not.toBe(
      callerKey(from("203.0.113.8")),
    );
  });

  it("depends on the secret", () => {
    const first = callerKey(from("203.0.113.7"));
    vi.stubEnv("RATE_LIMIT_SECRET", "another-secret-" + "y".repeat(32));
    expect(callerKey(from("203.0.113.7"))).not.toBe(first);
  });

  it("is 64 hex characters and does not contain the IP", () => {
    const key = callerKey(from("203.0.113.7"));
    expect(key).toMatch(/^[0-9a-f]{64}$/);
    expect(key).not.toContain("203.0.113.7");
  });

  it("puts callers without the header (or with an empty one) into one shared bucket", () => {
    expect(callerKey(from())).toBe(callerKey(from("")));
    expect(callerKey(from())).not.toBe(callerKey(from("203.0.113.7")));
  });

  it.each([
    ["missing", undefined],
    ["empty", ""],
    ["too short", "short"],
    ["padded with a space", " " + "z".repeat(40)],
    ["padded with a newline", "z".repeat(40) + "\n"],
  ])("throws when the secret is %s", (_name, value) => {
    vi.stubEnv("RATE_LIMIT_SECRET", value);
    expect(() => callerKey(from("203.0.113.7"))).toThrow(/RATE_LIMIT_SECRET/);
  });
});
