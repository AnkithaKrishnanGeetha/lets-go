import { describe, expect, it } from "vitest";
import { hashToken } from "./hashToken";

describe("hashToken", () => {
  it("gives the known SHA-256 value for 'abc'", () => {
    expect(hashToken("abc")).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
  });

  it("gives 64 lowercase hex characters", () => {
    expect(hashToken("some-token")).toMatch(/^[0-9a-f]{64}$/);
  });

  it("gives the same hash for the same token", () => {
    expect(hashToken("same")).toBe(hashToken("same"));
  });

  it("gives different hashes for different tokens", () => {
    expect(hashToken("token-a")).not.toBe(hashToken("token-b"));
  });
});
