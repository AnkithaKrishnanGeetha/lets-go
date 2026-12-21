import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { parseEnv } from "node:util";
import { defineConfig } from "vitest/config";

// Vitest does not read .env.local on its own. Load only DATABASE_URL (for the local database tests).
const envFile = path.resolve(import.meta.dirname, ".env.local");
const DATABASE_URL = existsSync(envFile)
  ? parseEnv(readFileSync(envFile, "utf8")).DATABASE_URL
  : undefined;

export default defineConfig({
  test: {
    environment: "node",
    env: DATABASE_URL ? { DATABASE_URL } : {},
    include: ["src/**/*.test.ts", "src/**/*.test.tsx"],
    coverage: {
      provider: "v8",
      // All source files count, also those no test imports, so the percentage is not flattering.
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["**/*.test.{ts,tsx}", "**/*.try.ts", "**/*.d.ts"],
      reporter: ["text-summary", "text", "html"],
    },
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
