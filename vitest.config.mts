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
    include: ["src/**/*.test.ts", "src/**/*.test.tsx", "e2e/**/*.test.ts"],
    coverage: {
      provider: "v8",
      // All source files count, also those no test imports, so the percentage is not flattering.
      include: ["src/**/*.{ts,tsx}"],
      exclude: [
        "**/*.test.{ts,tsx}",
        "**/*.try.ts",
        "**/*.d.ts",
        // Temporary (follow-up F16): screens and browser hooks that need a real browser (Playwright,
        // after task 11) are listed BY NAME, so a new screen file counts towards the 80 % until it is
        // added here on purpose. When Playwright exists, decide how browser coverage is measured (merge
        // it into this number or keep these files out); deleting the lines alone would show them as untested.
        "src/components/place-search-box.tsx",
        "src/components/trip-saved-dialog.tsx",
        "src/components/trip-page.tsx",
        "src/components/day-page.tsx",
        "src/components/trip-form/trip-form-screen.tsx",
        "src/components/trip-form/dates-section.tsx",
        "src/components/trip-form/activities-section.tsx",
        "src/components/trip-form/group-section.tsx",
        "src/components/trip-form/destination-section.tsx",
        "src/components/trip-form/deletion-section.tsx",
        "src/components/trip-form/transport-section.tsx",
        "src/components/trip-form/trip-form-fields.tsx",
        "src/components/trip-form/edit-trip-screen.tsx",
        "src/components/trip-form/save-notes-dialog.tsx",
        "src/app/layout.tsx",
        "src/app/trips/*/page.tsx",
        "src/app/trips/*/layout.tsx",
        "src/app/trips/*/*/page.tsx",
        "src/app/trips/*/*/*/page.tsx",
        "src/components/trip-area.tsx",
        "src/components/trip-context.tsx",
        "src/components/trip-scenery.tsx",
        "src/lib/useTrip.ts",
        "src/lib/useWeather.ts",
        "src/lib/useNow.ts",
        "src/lib/tripForm/useTripForm.ts",
        "src/lib/tripForm/usePlaceSearch.ts",
        "src/lib/planB/usePlanB.ts",
        "src/components/plan-b/plan-b-dialog.tsx",
        "src/components/plan-b/plan-b-provider.tsx",
        "src/lib/planB/useAccept.ts",
        "src/lib/useToast.ts",
        "src/components/system/system-dashboard.tsx",
        "src/app/system/page.tsx",
      ],
      reporter: ["text-summary", "text", "html"],
      // The rule (CLAUDE.md §10.8): `npm run test:coverage` fails when any overall measure is under 80 % (not per file).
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
