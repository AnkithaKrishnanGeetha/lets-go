import { describe, expect, it } from "vitest";
import { bearerToken } from "./bearerToken";

const TOKEN = "A".repeat(43);

function requestWith(authorization?: string): Request {
  const headers = new Headers();
  if (authorization !== undefined) headers.set("authorization", authorization);
  return new Request("http://localhost/api/v1/test", { headers });
}

describe("bearerToken", () => {
  it.each(["Bearer", "bearer", "BEARER", "bEaReR"])(
    "reads the token when the scheme is written %s (HTTP scheme names ignore case)",
    (scheme) => {
      expect(bearerToken(requestWith(`${scheme} ${TOKEN}`))).toBe(TOKEN);
    },
  );

  it.each([
    ["no Authorization header", undefined],
    ["an empty header", ""],
    ["another scheme", `Basic ${TOKEN}`],
    ["the scheme without a token", "Bearer"],
    ["the scheme and a space only", "Bearer "],
    ["two tokens", `Bearer ${TOKEN} ${TOKEN}`],
    ["a token without the scheme", TOKEN],
  ])("returns an empty string for %s", (_name, header) => {
    expect(bearerToken(requestWith(header))).toBe("");
  });
});
