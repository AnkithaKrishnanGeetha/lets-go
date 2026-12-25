import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  reactCompiler: true,
  // Every API response (success and error) tells browsers and search engines to keep
  // private links private (CLAUDE.md section 5.5).
  async headers() {
    return [
      {
        source: "/api/v1/:path*",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Robots-Tag", value: "noindex" },
          { key: "Cache-Control", value: "no-store" },
        ],
      },
      // The trip page has the private token in its address: never send it on as a referrer.
      {
        source: "/trips/:path*",
        headers: [{ key: "Referrer-Policy", value: "no-referrer" }],
      },
      // The system dashboard (REQ-5.2): owner-only figures, never indexed or sent on as a referrer.
      {
        source: "/system",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Robots-Tag", value: "noindex" },
        ],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
