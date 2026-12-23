import { defineConfig } from "@playwright/test";

// Browser tests (follow-up F16). Not part of `npm run check`: run them with `npm run e2e`
// (first `npm run e2e:install`). They need the local Supabase database (`supabase start`).
// They start their own dev server on port 3200. Next allows one dev server per folder, so stop
// `npm run dev` first (or run the tests from another worktree).
const PORT = 3200;

export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.spec.ts",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  retries: 0,
  reporter: [["list"], ["html", { open: "never" }]],
  globalSetup: "./e2e/global-setup.ts",
  globalTeardown: "./e2e/global-teardown.ts",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
  },
  // Every spec runs on a phone and on a laptop (the app must work at both, CLAUDE.md 13.1).
  projects: [
    {
      name: "phone",
      use: { browserName: "chromium", viewport: { width: 390, height: 844 } },
    },
    {
      name: "laptop",
      use: { browserName: "chromium", viewport: { width: 1280, height: 800 } },
    },
  ],
  webServer: {
    command: `npx next dev -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    // Never attach to something else already listening on this port: it could be another app
    // with another database. A busy port stops the run instead.
    reuseExistingServer: false,
    // Next picks its env files by NODE_ENV. Fix it, so the server reads the same files as the
    // database guard in e2e/global-setup.ts, whatever the shell has exported.
    env: { NODE_ENV: "development", PLAN_B_ENABLED: "true" },
    timeout: 120_000,
  },
});
