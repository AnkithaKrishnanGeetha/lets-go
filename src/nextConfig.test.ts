import { describe, expect, it } from "vitest";
import nextConfig from "../next.config";

describe("security headers", () => {
  it("sends Referrer-Policy: no-referrer on trip pages and API responses", async () => {
    const rules = (await nextConfig.headers?.()) ?? [];
    for (const source of ["/trips/:path*", "/api/v1/:path*"]) {
      const rule = rules.find((r) => r.source === source);
      expect(rule?.headers).toContainEqual({
        key: "Referrer-Policy",
        value: "no-referrer",
      });
    }
  });
});
