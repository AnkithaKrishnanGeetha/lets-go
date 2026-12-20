import { describe, expect, it } from "vitest";
import { createToken } from "./createToken";
import { isWellFormedToken } from "./isWellFormedToken";

const valid = "A".repeat(43);

describe("isWellFormedToken", () => {
  it("accepts a token made by createToken", () => {
    expect(isWellFormedToken(createToken().token)).toBe(true);
  });

  it("accepts letters, digits, '-' and '_' at the right length", () => {
    expect(isWellFormedToken("aZ09-_".padEnd(43, "x"))).toBe(true);
  });

  it("rejects an empty string", () => {
    expect(isWellFormedToken("")).toBe(false);
  });

  it("rejects 42 and 44 characters", () => {
    expect(isWellFormedToken(valid.slice(1))).toBe(false);
    expect(isWellFormedToken(valid + "A")).toBe(false);
  });

  it.each(["+", "/", "=", " ", "\n", "é"])(
    "rejects a 43-character string containing %j",
    (bad) => {
      expect(isWellFormedToken(valid.slice(1) + bad)).toBe(false);
      expect(isWellFormedToken(bad + valid.slice(1))).toBe(false);
    },
  );

  it("rejects a trailing newline (regex end anchor)", () => {
    expect(isWellFormedToken(valid.slice(1) + "\n")).toBe(false);
  });

  it("rejects a megabyte string", () => {
    expect(isWellFormedToken("A".repeat(1_000_000))).toBe(false);
  });

  it("rejects values that are not strings", () => {
    expect(isWellFormedToken(null)).toBe(false);
    expect(isWellFormedToken(undefined)).toBe(false);
    expect(isWellFormedToken(123)).toBe(false);
    expect(isWellFormedToken(["a"])).toBe(false);
  });
});
