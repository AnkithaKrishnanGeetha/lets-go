import { describe, expect, it } from "vitest";
import nextConfig from "../../../../next.config";

describe("security headers for /api/v1", () => {
  it("sets no-referrer, noindex and no-store on every API response", async () => {
    const rules = (await nextConfig.headers?.()) ?? [];
    const rule = rules.find((r) => r.source === "/api/v1/:path*");

    expect(rule).toBeDefined();
    expect(rule?.headers).toEqual(
      expect.arrayContaining([
        { key: "Referrer-Policy", value: "no-referrer" },
        { key: "X-Robots-Tag", value: "noindex" },
        { key: "Cache-Control", value: "no-store" },
      ]),
    );
  });
});
