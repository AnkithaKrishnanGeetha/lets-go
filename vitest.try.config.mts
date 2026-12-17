import path from "node:path";
import { defineConfig } from "vitest/config";

// Runs the "try-it" scripts (*.try.ts) that print results for a manual check.
// They are not part of `npm test`.
export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.try.ts"],
  },
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
      "server-only": path.resolve(
        import.meta.dirname,
        "test/stubs/server-only.ts",
      ),
    },
  },
});
