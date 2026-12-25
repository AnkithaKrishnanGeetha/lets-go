import { describe, expect, it } from "vitest";
import nextConfig from "../next.config";

describe("security headers", () => {
  it("sends Referrer-Policy: no-referrer on trip pages, API responses and the system dashboard", async () => {
    const rules = (await nextConfig.headers?.()) ?? [];
    for (const source of ["/trips/:path*", "/api/v1/:path*", "/system"]) {
      const rule = rules.find((r) => r.source === source);
      expect(rule?.headers).toContainEqual({
        key: "Referrer-Policy",
        value: "no-referrer",
      });
    }
  });

  it("keeps the system dashboard out of search engines", async () => {
    const rules = (await nextConfig.headers?.()) ?? [];
    const rule = rules.find((r) => r.source === "/system");
    expect(rule?.headers).toContainEqual({
      key: "X-Robots-Tag",
      value: "noindex",
    });
  });
});
