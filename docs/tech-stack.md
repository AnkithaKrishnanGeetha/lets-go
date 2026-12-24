# Let's Go? - Tech Stack Decisions

Version 2.1 · 24 Dec 2026 · Final decisions and trade-offs. Background, explanations and the options compared are in `LetsGo_Technical_Handoff.md`.

---

## Summary

| # | Layer | Decision |
|---|---|---|
| 1 | Language | TypeScript (strict mode) |
| 2 | Frontend framework | Next.js + React |
| 3 | Frontend styling | Tailwind CSS + shadcn/ui + lucide icons |
| 4 | Backend | Next.js Route Handlers (REST, `/api/v1/...`) as thin entry points; business logic in `src/server/` (one folder per feature + shared folders); no Server Actions |
| 5 | Database type | PostgreSQL, with `jsonb` for flexible parts |
| 6 | Database hosting | Supabase (Frankfurt), used only as the database |
| 7 | Database access | Drizzle ORM + Drizzle Kit migrations; session pooler connection string; row-level security on, nothing allowed from the browser |
| 8 | App hosting | Vercel, Hobby (free) plan; frontend + backend in one deploy, Frankfurt region |
| 9 | Auth | No login in the MVP: private owner and share links (hashed tokens) |
| 10 | IDE / AI coding | VS Code + Claude Code + Warp, Git + GitHub; Lovable only for the prototype |
| 11 | AI | Claude Haiku (Sonnet if quality requires) via Vercel AI SDK, with Zod schemas |
| 12 | Data providers | Google Places API (New), Google Routes API, Open-Meteo |
| 13 | Validation | Zod |
| 14 | Testing | Vitest (unit); Playwright for browser tests (`e2e/`, `npm run e2e`) |
| 15 | Linting & formatting | ESLint + Prettier |
| 16 | Type check | TypeScript compiler (`tsc`), strict mode |
| 17 | Automated checks | Git hooks (Husky + lint-staged) + GitHub Actions |
| 18 | Containers | Docker for the local Supabase database (Supabase CLI); app deploys without Docker |
| 19 | Scheduled jobs | Supabase Cron: nightly deletion, defined in a Drizzle migration |
| 20 | Analytics | `events` table in Postgres |
| 21 | Package manager | npm |

**Open (not a stack decision):** fill button label, "Use my plan" or "Let's go!" (requirements Q1).

---

## 1. Language: TypeScript (strict mode)

**Why it fits:** the `Situation` and `Option` shapes become a checked contract between screens, API and Plan B engine; mistakes in AI-written code show up before the app runs. Lovable also generates TypeScript.

- ➕ Catches wrong field names and missing data early
- ➕ Expected in React/Next.js jobs
- ➖ Learning curve; slightly more code

---

## 2. Frontend framework: Next.js + React

**Why it fits:** a mobile-first web app with no download, opened from private links; pages and backend in one project and one deploy.

- ➕ Fast, mobile-friendly pages; server code keeps API keys secret
- ➕ One project, one deploy to Vercel
- ➖ More concepts than plain React (server vs browser code, routing conventions)
- ➖ Lovable output (Vite) needs light porting: reuse screens and styling, not its structure

---

## 3. Frontend styling: Tailwind CSS + shadcn/ui + lucide

**Why it fits:** the same tools Lovable uses, so the prototype's look and components carry over.

- ➕ Fast, consistent mobile-first UI; easy for AI tools to generate
- ➖ Long class lists in the markup take getting used to

---

## 4. Backend: Next.js Route Handlers, logic in `src/server/`

**Why it fits:** only about a third of Let's Go? is basic CRUD. The core (Plan B engine, AI extraction, token links) needs server logic with secret keys. Route Handlers are thin entry points; `src/server/` holds the logic, reached by import only. New features get their own folder (e.g. `itinerary/`, `alerts/`) and reuse the shared ones (`providers/`, `db/`, `tokens/`).

- ➕ One project, one deploy, no CORS setup, shared types
- ➕ Clear, testable REST API; the frontend only knows the API
- ➕ Logic stays portable: moving to a separate server later takes 1–2 days (Fastify) or a rewrite of the engine only (FastAPI)
- ➖ Separation is a rule to follow, not a hard wall (enforced with `server-only` and build rules)
- ➖ Runs as short-lived functions with a time limit (300 s on the free plan, enough for Plan B)

---

## 5. Database type: PostgreSQL + `jsonb`

**Why it fits:** structured, linked data (trip → activities, Plan B requests → options, events) with a deletion promise and a measurable success metric.

- ➕ Deletion and success metric are simple queries; linked data deleted via cascade
- ➕ Fast, unique token-hash lookups
- ➕ `jsonb` keeps flexibility for Situation snapshots and raw AI output
- ➖ Tables must be designed up front; changes need migrations

---

## 6. Database hosting: Supabase (Frankfurt), database only

**Why it fits:** matches the bootcamp's recommended stack, has the friendliest dashboard, a local copy for development and built-in Cron for the deletion job. No Supabase Auth and no browser access: only the backend connects.

- ➕ Free for the MVP; EU region
- ➕ Supabase CLI gives a full local database (Docker)
- ➕ Built-in Cron
- ➖ Free projects pause after a quiet week: open the dashboard or use the app before tests and demos
- ➖ Browser access exists by default and must be locked down (row-level security on every table, no policies)
- ➖ Direct connection is IPv6 only, so the app connects via the session pooler

---

## 7. Database access: Drizzle ORM + migrations, session pooler

**Why it fits:** tables are defined once in `schema.ts` (types come from it), every table change is a migration file in Git, and it works with any Postgres.

**Connection:** the Supabase **session pooler** connection string for the app, migrations and CI (works from Vercel and GitHub Actions, no extra settings). Local development uses the Supabase CLI's local string.

- ➕ Typed queries; one source of truth for tables
- ➕ Same migrations for local and cloud; row-level security and the Cron job live in migrations too
- ➕ Portable to any Postgres host
- ➖ One more library to learn; about ½ day extra setup
- ➖ Session pooler is fine at MVP scale; many simultaneous users would need the transaction pooler later (one-line change)

---

## 8. App hosting: Vercel, Hobby plan, Frankfurt

**Why it fits:** built for Next.js; frontend and backend deploy together from GitHub.

- ➕ No setup; preview link for every change (user tests, reviews)
- ➕ Frankfurt region close to Supabase and users
- ➖ Hobby is for non-commercial use only: switch to Pro if the pre-sale involves real sales
- ➖ Keep logic out of Vercel-only features

---

## 9. Auth: private token links (no login)

**Why it fits:** delivers "start instantly, no account needed" (Goal 4) and collects no personal data (C-G8). Owner link = full access; share link = read-only. Only hashes of tokens are stored.

- ➕ Zero friction; companions view the trip on any phone
- ➕ Simpler privacy; a few small, tested functions
- ➖ Lost link = lost trip (stated clearly in the UI; "Email it to me" helps)
- ➖ Whoever has the owner link has full access (PIN later)
- ➖ Randomness and hashing must be done right (Node's `crypto`)

---

## 10. IDE / AI coding: VS Code + Claude Code + Warp, Git + GitHub

**Why it fits:** Claude Code follows the build rules (`CLAUDE.md`), builds features across screens, API, engine and database, and runs the tests. Warp is the terminal. Lovable stays for the clickable prototype.

- ➕ Rules applied in every task; every change visible as a diff
- ➖ Easy to accept code you don't understand: ask for explanations
- ➖ Needs a paid Claude plan or API usage
- ➖ Work in small tasks and commit often

---

## 11. AI: Claude Haiku via Vercel AI SDK + Zod

**Why it fits:** both AI jobs are small and structured (read the pasted plan; pick 2–3 options from code-checked places), so a fast, cheap model fits the 60 s goal. The AI SDK keeps the provider swappable; Zod checks every answer.

- ➕ Strong instruction following and structured output
- ➕ Paid API keeps trip content out of training (confirm current terms)
- ➕ Provider switch is one line in `server/providers/ai.ts`
- ➖ Paid from the first call (very small at MVP scale)
- **Upgrade path:** Sonnet for reading the plan if the F1 quality test shows wrong dates or times

---

## 12. Data providers: Google Places (New), Google Routes, Open-Meteo

**Why it fits:** Google has the best opening-hours data (core of the "open at arrival" check) and travel times (the "reachable" check); in the MVP on foot and by car, public transport comes later (requirements decision #23). Open-Meteo gives hourly weather without a key.

- ➕ Google's free monthly allowances likely cover MVP scale
- ➖ Paid beyond the allowances; price tier depends on fields requested
- ➖ Needs a billing account and a budget alert
- ➖ Open-Meteo is free for non-commercial use only

---

## 13. Validation: Zod

**Why it fits:** checks data from outside (API input, AI output, provider responses, the Create trip form, environment variables) while the app runs, using the same shapes as the TypeScript types. Enforces "AI picks, code checks".

- ➕ Works with the AI SDK, React Hook Form and Drizzle
- ➖ Schemas and types must stay in sync (derive types from schemas)

---

## 14–16. Code quality: Vitest, ESLint + Prettier, TypeScript check

**Why it fits:** the setup principles require tested check functions, and Goal 2 (≥ 85% of suggestions pass all checks) depends on them.

| Tool | Checks |
|---|---|
| ESLint | How the code is written |
| Prettier | How the code looks |
| TypeScript (`tsc`) | Whether data shapes match |
| Vitest | Whether the code does the right thing |

- ➕ Industry standard; work with Next.js out of the box
- ➖ Several tools to configure; strict mode reports more errors at first

---

## 17. Automated checks: Git hooks + GitHub Actions

- **pre-commit** (Husky + lint-staged): lint + format changed files
- **pre-push:** type check + tests
- **GitHub Actions:** everything again on every pull request and every push to `main`, plus the database tests, the build, the secret scan and the audit gate
- **Database deploys (task 12f):** after a merge to `main` that changes a migration, a second workflow applies it to the preview and then the production database and checks each ledger (Vercel deploys the app by itself)

- ➕ Mistakes caught before they leave the laptop; CI as a safety net that can't be skipped
- ➖ Small setup (hooks, lint-staged config, one workflow file)

---

## 18. Containers: Docker for the local Supabase database

**Why it fits:** the Supabase CLI runs a local database in Docker for safe testing of migrations and the deletion job, and it's a learning goal. The app deploys to Vercel without Docker.

- ➕ Safe local testing; works offline; learning value
- ➖ Docker Desktop is heavy on a laptop; one more tool to learn

---

## 19. Scheduled jobs: Supabase Cron

**Why it fits:** the nightly deletion is one SQL statement inside the database (linked data goes via cascade), defined in a Drizzle migration. Meets REQ-4.4.

- ➕ Simple and reliable; no extra endpoint or secret
- ➖ Logic lives in the database, not in `src/server/`, and is tied to Supabase: test it on the local database

---

## 20. Analytics: `events` table in Postgres

**Why it fits:** enough to measure the success metric (50 trips with an accepted Plan B; ≥ 50% of requests end with an accepted option). Events are anonymous: request ID, option ID, event type, no trip content (C-G10).

- ➕ No extra tool, no cookies or tracking scripts, no consent banner
- ➖ No ready-made dashboards; you write the queries

---

## 21. Package manager: npm

**Why it fits:** comes with Node.js and matches tutorials, Next.js, shadcn/ui and bootcamp docs; Vercel detects it automatically.

- ➕ Nothing extra to install
- ➖ Slower than alternatives (irrelevant at MVP size)
- **Rule:** npm only; commit `package-lock.json`, never `node_modules/`

---

## Change log

| Date | Change |
|---|---|
| 11 Dec 2026 | v1.0: first version after the tech stack discussion |
| 11 Dec 2026 | v1.1: testing, linting/formatting and type check marked open |
| 14 Dec 2026 | v1.2: backend = Next.js Route Handlers; database hosting reopened; analytics and npm added |
| 15 Dec 2026 | v1.3: stack finalised |
| 15 Dec 2026 | v2.0: trimmed to final decisions and trade-offs; explanations and compared options remain in the Technical Handoff |
| 24 Dec 2026 | v2.1: §17 names the migration workflow (task 12f) |
