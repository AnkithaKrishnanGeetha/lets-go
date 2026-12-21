import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createToken } from "./createToken";
import { deriveShareToken } from "./deriveShareToken";
import { isWellFormedToken } from "./isWellFormedToken";

// A made-up value for tests only (at least 32 characters). Low-looking on purpose, so secret scanners do not flag it.
const SECRET = "not-a-real-secret-for-unit-tests-only";

describe("deriveShareToken", () => {
  beforeEach(() => {
    vi.stubEnv("SHARE_TOKEN_SECRET", SECRET);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("matches known HMAC-SHA256 values (computed with Python's hmac module)", () => {
    expect(deriveShareToken("owner-token-one")).toBe(
      "b4tcKYClWLpjndccd6LtwZd1ajCfjTK4yRVJUoVmrss",
    );
    expect(deriveShareToken("owner-token-two")).toBe(
      "CCcQ8k729lEDNSzes7MllyqLZ7wxJsZqWxILJYGgVFc",
    );
  });

  it("gives the same share token for the same owner token", () => {
    const { token } = createToken();
    expect(deriveShareToken(token)).toBe(deriveShareToken(token));
  });

  it("gives different share tokens for different owner tokens", () => {
    expect(deriveShareToken(createToken().token)).not.toBe(
      deriveShareToken(createToken().token),
    );
  });

  it("gives a different share token when the secret changes", () => {
    const { token } = createToken();
    const first = deriveShareToken(token);
    vi.stubEnv("SHARE_TOKEN_SECRET", SECRET + "-changed");
    expect(deriveShareToken(token)).not.toBe(first);
  });

  it("makes a well-formed token that differs from the owner token", () => {
    const { token } = createToken();
    const share = deriveShareToken(token);
    expect(isWellFormedToken(share)).toBe(true);
    expect(share).not.toBe(token);
  });

  it("throws a clear error when the secret is missing", () => {
    vi.stubEnv("SHARE_TOKEN_SECRET", "");
    expect(() => deriveShareToken("x")).toThrow(
      "SHARE_TOKEN_SECRET is not set",
    );
  });

  it.each([
    ["a trailing newline", SECRET + "\n"],
    ["a trailing space", SECRET + " "],
    ["a leading space", " " + SECRET],
    ["only spaces", " ".repeat(40)],
  ])("throws when the secret has %s", (_name, secret) => {
    vi.stubEnv("SHARE_TOKEN_SECRET", secret);
    expect(() => deriveShareToken("x")).toThrow(
      "must not start or end with spaces or a newline",
    );
  });

  it("throws when the secret is shorter than 32 characters", () => {
    vi.stubEnv("SHARE_TOKEN_SECRET", "a".repeat(31));
    expect(() => deriveShareToken("x")).toThrow(/at least 32 characters/);
    vi.stubEnv("SHARE_TOKEN_SECRET", "a".repeat(32));
    expect(() => deriveShareToken("x")).not.toThrow();
  });
});
