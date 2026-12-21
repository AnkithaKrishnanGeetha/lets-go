import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { metadata } from "./page";

describe("/trips/new route (follow-up F18)", () => {
  it("is a real page, so /trips/[token] never reads 'new' as a trip token", () => {
    expect(existsSync(path.join(__dirname, "page.tsx"))).toBe(true);
  });
  it("has a title", () => {
    expect(String(metadata.title)).toContain("Create your trip");
  });
});
