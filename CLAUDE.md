@AGENTS.md

# Let's Go? - Build Rules for the Coding Agent

Version 2.15 · 25 Dec 2026 · Give this file to the coding agent (e.g. as `CLAUDE.md`) and follow it in every task.

## Project in one paragraph

Let's Go? is a mobile-first web app for leisure travellers (primary persona: Julia, 38, family of four). When a trip plan breaks (rain, tired or sick child, boredom, traffic), the traveller taps a reason and gets 2–3 checked alternatives that are open, reachable, suitable for the group and arrive before the next planned activity. No login: trips are accessed via private links. Success metric: 50 real trips with at least one accepted Plan B in month one.

Source documents (all in `docs/`): `requirements.md` (acceptance criteria), `user-flow.md`, `tech-stack.md`. Tasks and status: `docs/implementationplan.md`.

---

## 1. Stack (do not change without asking)

- TypeScript (strict mode) everywhere: React screens in `.tsx`, API and logic in `.ts`
- Next.js + React, Tailwind CSS + shadcn/ui + lucide icons
- Backend: **Next.js Route Handlers** (REST under `/api/v1/...`), all logic in `src/server/`, deployed with the frontend on Vercel Hobby (functions region Frankfurt)
- PostgreSQL on **Supabase (Frankfurt), used only as the database**, accessed with **Drizzle ORM**; table changes only through **Drizzle Kit migrations**; connection via the Supabase **session pooler** connection string
- Local development database: **Supabase CLI in Docker** (`supabase start`)
- Nightly deletion: **Supabase Cron** (pg_cron), defined in a Drizzle custom migration
- Package manager: **npm** only
- Vercel AI SDK + Claude Haiku, Zod for all schemas
- Google Places API (New), Google Routes API, Open-Meteo
- Vitest for tests, ESLint + Prettier, TypeScript check (`tsc`); Git hooks with Husky + lint-staged; GitHub Actions for CI

Never add a new library, service or provider without asking first and explaining why.

---

## 2. Architecture rules

1. **Three layers, always:** Screens → API → Plan B engine → data providers (places, routes, weather, AI).
2. **Screens never call the AI, external APIs or the database directly.** They only call the backend API.
3. **All frontend API calls go through one file:** `src/lib/apiClient.ts`. The base path `/api/v1` is set once in that file (same domain, no environment variable needed). Screens never call `fetch` directly.
4. **No Next.js Server Actions.** The frontend reaches the backend only through Route Handlers. No database, AI or provider calls inside page components.
5. **API routes are thin:** read the request, validate with Zod, call code in `src/server/`, return JSON. No business logic in routes.
6. **The Plan B engine is a separate module** with a `Situation` input type and an `Option` output type. It doesn't know where the Situation comes from.
7. **API rules:** plain JSON in and out, versioned paths (`/api/v1/...`), tokens in the path or a header, no cookies or framework sessions.
8. **No hard-coded assumptions** like "there is exactly one booking". `fixedCommitments` is a list (empty in the MVP).
9. **Small files with one job each.** Never put everything in one big file because it was faster to generate.
10. **Only `app/` creates URLs.** Route Handlers in `src/app/api/v1/` are the only entry points; `src/server/` is reached by import only. Every file in `src/server/` starts with `import "server-only"`.
11. **One folder per feature in `src/server/`** (`trips/`, `planb/`, `health/` and `system/` now; `itinerary/`, `personalisation/`, `alerts/`, `suggestions/`, `users/` later). Features use the shared folders (`providers/`, `db/`, `tokens/`, `logging/`) and never import another feature's internals. If two features need the same logic, move it to a shared place.

12. **Names come from `src/shared/`.** The Zod schemas there define every field and type name (`Trip`, `Group`, `Activity`, `Situation`, `Option`, `checks.open` / `reachable` / `groupFit` / `timeWindow`, and so on). Import and reuse them; never invent synonyms or rename. If a task needs a new field or a rename, stop and propose it first.

**Enforced by ESLint:** rules 2.2 and 2.10 (only `src/app/api/` and `src/server/` import from `src/server/`), 2.3 and 2.5 and 9.1 (the global `fetch` only in `src/lib/apiClient.ts`, `src/server/providers/` and tests) and 2.10 (every `src/server/` file starts with `import "server-only"`) are checked by `npm run lint` (`eslint.config.mjs`) and proven by `src/architectureRules.test.ts`. Known gaps: import paths held in variables, string concatenation, casts such as `(window as Window).fetch`.
---

## 3. Folder structure

```
src/
  app/              → screens (pages); only this folder creates URLs
  app/api/v1/       → thin API routes (the only entry points to the backend)
  lib/apiClient.ts  → the only place the frontend calls the API
  server/           → business logic, reached by import only ("server-only")
    trips/          → feature: create, read, update, delete trips; read the pasted plan with AI; prompts, tests
    planb/          → feature: engine, check functions, prompts, tests
    health/         → feature: health check (database answers?) for GET /api/v1/health
    system/         → feature: system dashboard figures + owner key check (REQ-5.2)
    providers/      → shared: places.ts, routes.ts, weather.ts, ai.ts
    db/             → shared: Drizzle schema.ts + queries + connection
    tokens/         → shared: token creation + hashing + owner-token lookup (findTripByOwnerToken)
    logging/        → shared: log(), traced(), request IDs (structured logs, never content)
  shared/           → Zod schemas + derived types (Situation, Option, Trip, API requests and responses)
drizzle/            → generated migration files (committed to Git)
supabase/           → Supabase CLI config for the local database
```

---

## 4. API endpoints (MVP)

| Endpoint | Purpose |
|---|---|
| `POST /api/v1/trips/extract` | AI reads the pasted plan (REQ-1.2, 1.3) |
| `POST /api/v1/trips` | Save a trip, return owner + share links |
| `GET / PATCH / DELETE /api/v1/trips/{ownerToken}` | View, edit, delete |
| `GET /api/v1/shared/{shareToken}` | Read-only view |
| `GET /api/v1/trips/{token}/weather?date=` | Hourly weather |
| `POST /api/v1/trips/{token}/plan-b` | Situation in → options out |
| `POST /api/v1/plan-b/{requestId}/accept` | Accept an option, update the day |
| `GET /api/v1/places/search?q=` | Destination and activity place suggestions for the form (no token; needs rate limiting, F5) |
| `GET /api/v1/admin/system` | System dashboard figures (REQ-5.2): owner key in the `Authorization: Bearer` header, the server keeps only `ADMIN_KEY_HASH`; 404 for a wrong key or when the hash is not set |
| `GET /api/v1/health` | Health check (REQ-5.1): database `select 1`, 200 or 503 with only a status; no token, no rate limit (B-41) |

The nightly deletion is not an endpoint: it runs as a Supabase Cron job inside the database.

**API contract:** the Zod schemas in `src/shared/` define every request and response. Both the Route Handlers and `apiClient.ts` use them; there is no separate API spec. When an endpoint changes, change its schema first.

---

## 5. Security and privacy rules

1. **Database access only from the backend** (`src/server/db/`). The connection string lives only in environment variables on the server.
2. **Never use `NEXT_PUBLIC_` variables for secrets.** That prefix puts values into browser code anyone can read.
3. **Supabase is only the Postgres database.** No Supabase Auth, no Supabase client library (browser or server); the browser never talks to Supabase directly. Only the backend connects, through Drizzle with the session pooler connection string. Row-level security is switched on for every table with **no policies**, so nothing is allowed through Supabase's public API.
4. **Tokens:** at least 128 bits from Node's `crypto` (never `Math.random`), separate owner and share tokens, store **only a hash** of each token.
5. **Trip pages** set `Referrer-Policy: no-referrer` and `noindex`.
6. **No personal data:** no names, email addresses or phone numbers. Only trip content.
7. **Deletion:** deleting a trip removes all linked data (cascade). A nightly Supabase Cron job deletes trips past their deletion date (opt-in: 30 days after trip end; otherwise at most 3 months), including any missed by earlier runs.
8. **No secrets in code or Git.** Use environment variables; keep `.env` files out of Git.
9. **Data that leaves the app is disclosed.** Whenever a feature sends data to an outside service (Google, the weather provider, the AI), the user is told at that point in plain language, and the privacy page (REQ-4.3) lists what each service receives. Never add an outside data flow without updating the requirement first (decision log #24).
10. **Secret scan:** CI scans the full Git history with gitleaks (pinned version, checksum checked); a finding fails the check. Known fake test values are listed one by one, with a reason, in `.gitleaksignore`. CI also runs `npm audit --omit=dev --audit-level=high`; a high or critical vulnerability in a shipped package fails the check. These two checks can turn CI red without any code change (a new advisory appears, or the download fails); fix by updating the package or retrying. Dependabot proposes weekly updates (`.github/dependabot.yml`).

---

## 6. Database rules

1. Define tables in Drizzle (`src/server/db/schema.ts`), never by clicking in the Supabase dashboard.
2. **Normal columns** for data you filter, sort, link or rely on (dates, deletion date, token hashes, activity times, event types).
3. **`jsonb`** only for data you store as a record and read back, or whose shape is still changing (Situation snapshot, raw AI extraction).
4. Activities are a proper table, never `jsonb`.
5. Use standard Postgres in application code. Supabase-specific SQL (row-level security, Supabase Cron) is allowed only in migrations, never in application code.
6. Table changes go through **Drizzle Kit migrations only**: edit `schema.ts` → `npx drizzle-kit generate` → apply to the local database first → merge it in its own pull request. **The cloud databases are migrated only by the migration workflow** (`.github/workflows/migrate.yml`) after the merge: preview first, then production, each followed by the ledger check. Never migrate a cloud database by hand from a laptop, except the documented emergency path in the deploy runbook. Commit every migration file.
7. Supabase-specific SQL (row-level security on every table, the Supabase Cron deletion job) goes into Drizzle **custom migrations**, so it's in Git too.
8. **Connections:** use the Supabase **session pooler** connection string (`DATABASE_URL`) for the app, migrations and CI. Never use the direct connection string (IPv6 only; Vercel and GitHub Actions can't reach it). Locally, use the Supabase CLI's local connection string.
9. Create one database client in `src/server/db/` and reuse it; don't open new connections per query.

---

## 7. Plan B engine and check rules

1. **AI picks and explains, code checks the facts.**
2. The AI only chooses from real places returned by the places API.
3. Each check is a small, separate, tested function:
   - Open at arrival and for at least 60 more minutes
   - Reachable within the disruption's travel-time limit (with the trip's transport)
   - Suitable for the group (no adult-only places when children are in the group)
   - Arrival before the next planned activity, or before 22:00 if there is none
   - Later: back in time for fixed commitments
4. Pre-filter in code (closed, too far in a straight line) **before** requesting travel times.
5. Request travel times for all candidates in **one** route matrix call.
6. Run independent calls (places, weather) **in parallel**.
7. Every option gets an ID. Log events (request, refresh, accept) anonymously with request and option IDs, **without trip content**.
8. **Logging goes through `src/server/logging/`** (`log`, `traced`, `withRequestId`). One JSON line per event, only allow-listed fields, never keys, coordinates, place names, free text or trip content. Wrap every provider and engine function in `traced(file, name, fn)`, so the log shows when it is entered and left and names the file that failed. Enter/exit lines are `debug` level (`LOG_LEVEL=debug` for triage and try-it scripts); failures are always logged at `error`.

---

## 8. AI rules

1. Call the AI only from `src/server/providers/ai.ts`, via the Vercel AI SDK. The model name is set in one place.
2. Every AI response is validated against a Zod schema. If validation fails, retry once, then return a clear error.
3. If the AI returns an option ID that wasn't in the candidate list, drop that option.
4. Send only what's needed: trip content. No tokens, no identifying data.
5. Prompts live with their feature (`trips/prompts.ts`, `planb/prompts.ts`), versioned in Git, never inline in routes.
6. Set a timeout on AI calls (about 20 s) so the 60 s goal holds.
7. Log model name, prompt version, duration and success per request (no trip content).

---

## 9. Data provider rules

1. One file per provider in `src/server/providers/`. Swapping a provider changes only that file.
2. Request only the fields needed (fewer fields can mean a cheaper pricing tier).
3. Cache weather per destination for 30 minutes; cache places briefly.
4. If weather fails, the view still works and shows "Weather unavailable".
5. Never call a provider from screen code.

---

## 10. Testing and code quality

1. Write tests (Vitest) for every check function, token logic and engine behaviour. Run tests after every change.
2. Keep the F1 50-scenario quality test as a runnable script.
3. ESLint + Prettier must pass. TypeScript strict mode, no `any` unless explained.
4. GitHub Actions runs on every pull request and every push to `main`: lint, format check, type check, database migrations, tests with coverage (the database tests must really run), the production build, the secret scan and the audit gate. Older runs on a pull request are cancelled by a newer push. A separate workflow, `migrate.yml`, applies the migrations to the preview and then the production database after a merge to `main` that changes `drizzle/` (or by the "Run workflow" button); its secrets (and the variable `EXPECTED_PROJECT_REF`) are in the GitHub environments `db-preview` and `db-production`, which only `main` can use. A third workflow, `uptime.yml`, calls the production `GET /api/v1/health` once a day (and by the "Run workflow" button); a failed run emails the owner (REQ-5.1).
5. Keep types simple: plain types for data shapes, no clever generics. Derive types from Zod schemas.
6. Code quality tools are ESLint, Prettier, TypeScript check and Vitest. Don't switch tools without asking.
7. **Git hooks (Husky + lint-staged):** pre-commit runs lint + format on changed files; pre-push runs the type check and tests. Never bypass them with `--no-verify`; fix the problem instead. If gitleaks is installed locally (`brew install gitleaks`, optional), pre-commit also scans the staged changes for secrets.
8. **Test coverage stays at or above 80 %** (statements, branches, functions and lines), checked by `npm run test:coverage` and in CI. The 80 % applies to the overall numbers, not to each file. Screens and browser hooks are excluded, by file name in `vitest.config.mts`, until Playwright tests exist; then decide how their coverage is measured (follow-up F16). Playwright tests do not feed into the Vitest numbers by themselves.

---

## 11. Local development

1. Run the local database with the Supabase CLI (`supabase start`, needs Docker Desktop).
2. Test every migration and the deletion job against the local database before applying anything to Supabase cloud.
3. Keep local and cloud connection strings in separate `.env` files that are not committed.

---

## 12. Packages and dependencies

1. Use **npm** only. Never mix package managers; if a `bun.lockb`, `yarn.lock` or `pnpm-lock.yaml` appears (e.g. from the Lovable export), remove it and run `npm install`.
2. Commit `package.json` and `package-lock.json`; never commit `node_modules/`.
3. Development-only tools (Vitest, ESLint, Prettier) are installed with `npm install -D`.
4. Ask before adding any new package, and explain why it's needed.

---

## 13. UX rules (from requirements)

1. Mobile-first (390 px), touch targets at least 44 px. Every screen also works at **laptop width** (the demo is shown on a laptop).
2. Navigation: tab bar Today / Trip / Share / Settings on the owner link, Today / Trip on the share link; no tab bar on the landing page, Create trip screen, privacy page or system dashboard `/system` (REQ-1.7, REQ-5.2).
3. Every action shows a loading state and a clear error message on failure.
4. Everything in English.

---

## 14. How to work

1. One small task at a time, ideally one requirement or acceptance criterion.
2. For bigger features, propose a plan first and wait for approval.
3. After each change: run tests and lint, summarise what changed and why.
4. Explain non-obvious code in plain language. The owner must be able to explain every part.
5. Ask instead of assuming when something is unclear.
6. Never skip or weaken a check, test or security rule to make something work. Flag the problem instead.
7. **Requirements stay the source of truth.** If something must work differently from `requirements.md` (a gap, a contradiction, or a better solution found during the build), stop and propose the change first. Only after approval: update `requirements.md` (the requirement, the decision log and the change log) in the same commit as the code. Never change behaviour without updating the requirement, and never update a requirement without approval.
8. **Findings that are not fixed now go to the backlog.** A review finding that the owner agrees not to fix in the current task (rare, harmless or waiting on another task) is written to `docs/backlog.md` as an item (problem, likelihood, proposed fix, status), not left only in the chat. A task that fixes an item names it in its PR and updates its status.

---

## 15. Safe changes

1. Put unfinished or risky features behind a simple on/off flag set on the server. No flag service.
2. Every change must be reversible: small commits, and roll back on Vercel if production breaks.
3. Database migrations must keep the previous app version working (add first, remove later).
4. Stubs and fake data are for development only and are never shown to real users as real.

---

## 16. Run commands

| Command                                   | Purpose                                                   |
| ----------------------------------------- | --------------------------------------------------------- |
| `npm run dev`                             | Start the dev server (http://localhost:3000)              |
| `npm test`                                | Run all Vitest tests once (`npm run test:watch` to watch) |
| `npm run test:coverage`                   | Tests + coverage report (`coverage/index.html`); fails when an overall measure is under 80 % |
| `npm run check`                           | Test with coverage + lint + typecheck + format check in one go |
| `npm run lint`                            | ESLint                                                    |
| `npm run typecheck`                       | TypeScript check (`tsc --noEmit`)                         |
| `npm run format` / `npm run format:check` | Prettier: fix / check                                     |
| `npm run build`                           | Production build                                          |
| `npm run e2e:install` | Once: download the Chromium browser for the browser tests (about 150 MB, outside the repo) |
| `npm run e2e` | Browser tests with Playwright (folder `e2e/`, phone and laptop width; needs `supabase start`; own dev server on port 3200, so stop `npm run dev` first; refuses to run unless `DATABASE_URL` is a plain local URL (a tunnel to a remote database looks local and cannot be detected); deletes the test trips it created; not part of `npm run check`, not in CI yet) |
| `npm run db:check-ledger` | Check that the database in `DATABASE_URL` (+ `DATABASE_CA_CERT` for the cloud) has exactly the committed migrations (with `LEDGER_CHECK=before`: that every applied migration matches, the rest pending); run by the migration workflow before and after each migrate, or by hand against the local database |
| `npm run try:planb` / `try:planb:google`  | Manual Plan B check with fake data / real Google (needs `GOOGLE_MAPS_API_KEY` in `.env.local`; costs money) |

Before saying a task is done, run `npm run check` (test with coverage, lint, typecheck, format check).

---

## 17. Task loop, definition of done, commits

The task list and status live in `docs/implementationplan.md`. Update the status there after every task.

**Task loop (one task at a time):**

1. Pick the next task. Plan it in plan mode, based on its requirement in `docs/requirements.md`.
2. List the tests in plain language before any code; compare with the acceptance criteria. Wait for approval.
3. Build it on a branch for the task (`task-4-places-routes`), run `npm run check`. Explain the changed files in plain language.
   For a task with a screen, also add or update the Playwright specs in `e2e/` for its acceptance criteria and run `npm run e2e` (not part of `npm run check`; backend-only tasks skip it).
4. If behaviour differs from `requirements.md`, propose the requirement change first (§14.7).
5. Independent review: a subagent gets only the requirement, this file and the changed files (skill `review-brief`).
6. Security review for tasks that touch security: tokens, database, routes, secrets, provider calls, data sent outside the app (skill `security-review`).
7. Report the findings, fix what the owner approves, re-run the checks.
8. Update the status in the plan (✅ only after the owner approves), commit on the branch, push the branch and open a pull request. The owner reviews and merges; never push to `main`, never merge yourself.

**Definition of done (every task):**

- The acceptance criteria of the named requirement(s) are met
- Tests added and passing; lint and type check pass
- For a task with a screen: Playwright specs added or updated, and `npm run e2e` passes
- No secrets in the code; `.env` files not committed
- `requirements.md` updated if behaviour changed (with approval)
- Independent review (and security review where it applies) done and its findings handled
- Status in `docs/implementationplan.md` updated
- The owner can explain what the code does

**Commits and pull requests:** small commits, message format `task 4: add places provider (REQ-2.3)`. Git hooks must pass; never use `--no-verify`. Every task is a pull request from its own branch; the PR text lists what changed, the checks run, the review findings and known limits. Commit, push and opening the PR each need the owner's approval.

---

## Change log

| Date | Change |
|---|---|
| 11 Dec 2026 | v1.0: first version |
| 14 Dec 2026 | v1.1: Route Handlers, npm, Supabase-only-as-database rule |
| 15 Dec 2026 | v1.2: final stack (Drizzle migrations, session pooler, Supabase Cron, Git hooks, local Supabase) |
| 15 Dec 2026 | v2.0: separate-backend option and CORS removed; API base path set in `apiClient.ts`; `trips/` feature folder; prompts per feature; Zod schemas in `src/shared/` are the API contract (no OpenAPI spec); laptop width and tab bar rules; sections renumbered |
| 16 Dec 2026 | v2.1: safe changes (flags, rollback, migrations, stubs) |
| 16 Dec 2026 | v2.2: rule 14.7, requirements stay the source of truth |
| 16 Dec 2026 | v2.3: run commands, task loop, definition of done and commit format (§16–17); doc paths point to `docs/` |
| 16 Dec 2026 | v2.4: rule 2.12, names come from `src/shared/` schemas; no synonyms |
| 18 Dec 2026 | v2.5: `logging/` shared folder and rule 7.8 (structured logs, `traced`); rule 5.9 (outside data is disclosed); `npm run check`; task loop with review steps and pull requests (§17) |
| 21 Dec 2026 | v2.6: rules 2.2, 2.3, 2.5, 2.10 and 9.1 are enforced by ESLint (`eslint.config.mjs`), tested in `src/architectureRules.test.ts` |
| 21 Dec 2026 | v2.7: rule 10.8 (coverage at least 80 %, screens and browser hooks excluded until Playwright, then decide how browser coverage is measured); `npm run check` runs `test:coverage` |
| 21 Dec 2026 | v2.8: rule 5.10 (gitleaks secret scan of the full history and `npm audit` gate for shipped packages in CI, dependabot); optional gitleaks in the pre-commit hook |
| 21 Dec 2026 | v2.9: rule 10.4 lists the CI triggers and gates; rule 10.8 says the 80 % is overall and the exclusions are listed by file name; CI fails when the database tests would be skipped (`REQUIRE_DB`) |
| 22 Dec 2026 | v2.10: browser tests with Playwright (`npm run e2e`, folder `e2e/`), kept out of `npm run check`, the coverage number and CI for now (follow-up F16); task loop and definition of done ask for specs and `npm run e2e` on tasks with a screen |
| 23 Dec 2026 | v2.11: backlog `docs/backlog.md` (items `B-<number>`) as the issue tracker, rule 14.8 (findings not fixed now go to the backlog); `docs/agents/issue-tracker.md` updated |
| 24 Dec 2026 | v2.12: rule 6.6, cloud databases are migrated only by the migration workflow `migrate.yml` (preview, then production, ledger check after each; task 12f); rule 10.4 names it; `npm run db:check-ledger` in §16 |
| 25 Dec 2026 | v2.13: `GET /api/v1/health` in §4, `health/` feature folder (§3, rule 2.11), daily `uptime.yml` workflow in rule 10.4 (follow-up F33, REQ-5.1) |
| 25 Dec 2026 | v2.14: `GET /api/v1/admin/system` in §4 and `system/` feature folder (§3, rule 2.11) for the system dashboard (REQ-5.2, F35); no tab bar on `/system` (§13.2); follow-ups now live in `docs/backlog.md` as feature items `F<number>` (Issue tracker) |
| 25 Dec 2026 | v2.15: `tokens/` also holds the owner-token lookup `findTripByOwnerToken` (§3), shared by `trips/` and `planb/` (refactor, branch `task-refactor-authorization`) |


## Agent skills

### Issue tracker

File-based backlog in `docs/backlog.md`: feature items `F<number>` (planned features and follow-ups) and problem items `B-<number>` (findings that are not fixed in the current task). Tasks and their status live in `docs/implementationplan.md`. See `docs/agents/issue-tracker.md`.

### Domain docs

Single-context (`GLOSSARY.md` + `docs/adr/` at the repo root). See `docs/agents/domain.md`.
