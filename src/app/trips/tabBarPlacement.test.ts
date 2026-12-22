import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const app = path.join(__dirname, "..");

// REQ-1.7: no tab bar on the landing page, the Create trip screen or the privacy page. The bar
// comes from the layout of /trips/[token]; these tests keep it from moving somewhere wider.
describe("where the tab bar layout lives (REQ-1.7)", () => {
  it("is the layout of /trips/[token]", () => {
    expect(existsSync(path.join(__dirname, "[token]", "layout.tsx"))).toBe(
      true,
    );
  });
  it("is not in the Create trip folder or the trips folder", () => {
    expect(existsSync(path.join(__dirname, "new", "layout.tsx"))).toBe(false);
    expect(existsSync(path.join(__dirname, "layout.tsx"))).toBe(false);
  });
  it("is not used by the root layout or the shell around every page", () => {
    for (const file of ["layout.tsx", "../components/app-shell.tsx"]) {
      const source = readFileSync(path.join(app, file), "utf8");
      expect(source).not.toMatch(/TripTabBar|TripArea|data-trip-tab-bar/);
    }
  });
});
