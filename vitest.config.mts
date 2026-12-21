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
      exclude: [
        "**/*.test.{ts,tsx}",
        "**/*.try.ts",
        "**/*.d.ts",
        // Temporary (follow-up F16): screens and browser hooks need a real browser (Playwright, after
        // task 11). Then decide how browser coverage is measured (merge it into this number or
        // keep screens out of it); deleting these lines alone would show the screens as untested.
        "src/components/*.tsx",
        "src/components/trip-form/**/*.tsx",
        "src/app/**/page.tsx",
        "src/app/layout.tsx",
        "src/lib/useTrip.ts",
        "src/lib/tripForm/useTripForm.ts",
        "src/lib/tripForm/usePlaceSearch.ts",
      ],
      reporter: ["text-summary", "text", "html"],
      // The rule (CLAUDE.md §10): `npm run test:coverage` fails when any measure is under 80 %.
      thresholds: { statements: 80, branches: 80, functions: 80, lines: 80 },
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
