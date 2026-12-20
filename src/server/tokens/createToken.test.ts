import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createToken } from "./createToken";
import { hashToken } from "./hashToken";
import { isWellFormedToken } from "./isWellFormedToken";

describe("createToken", () => {
  it("makes a 43-character base64url token that decodes to 32 bytes", () => {
    const { token } = createToken();
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(Buffer.from(token, "base64url")).toHaveLength(32);
  });

  it("returns the hash of its own token", () => {
    const { token, hash } = createToken();
    expect(hash).toBe(hashToken(token));
  });

  it("returns a 64-character hex hash that differs from the token", () => {
    const { token, hash } = createToken();
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hash).not.toBe(token);
  });

  it("makes a token that passes the format check", () => {
    expect(isWellFormedToken(createToken().token)).toBe(true);
  });

  it("never repeats a token or a hash over 1000 calls", () => {
    const tokens = new Set<string>();
    const hashes = new Set<string>();
    for (let i = 0; i < 1000; i++) {
      const { token, hash } = createToken();
      tokens.add(token);
      hashes.add(hash);
    }
    expect(tokens.size).toBe(1000);
    expect(hashes.size).toBe(1000);
  });

  it("uses Node's crypto randomBytes and never Math.random", () => {
    const source = readFileSync(
      path.join(import.meta.dirname, "createToken.ts"),
      "utf8",
    );
    expect(source).toContain("randomBytes");
    expect(source).not.toContain("Math.random");
  });
});
