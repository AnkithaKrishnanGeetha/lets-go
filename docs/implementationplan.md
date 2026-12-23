# Let's Go? - Implementation Plan

Version 1.9 · 18 Dec 2026 · Living document: update the status after every task. In the repo: `docs/implementationplan.md`.

**Goal:** a working MVP for the demo in 3 weeks (about 30–35 hours per week, ~100 hours in total).
**Method:** lightweight spec-driven development with our own task list (no OpenSpec). `requirements.md` is the spec; every task names its requirement; tests come from the acceptance criteria.

---

## 1. How we work

### Task loop (one task at a time)

1. Pick the next task from the table (section 3).
2. In Claude Code (VS Code), ask for a plan in **plan mode**: "Plan task N: [task], based on [REQ-x.y] in `docs/requirements.md`." Ask Claude to list the tests it will write, in plain language, before any code. Compare the list with the acceptance criteria.
3. Review the plan. Remove anything that isn't needed for this task.
4. Approve. Claude builds it and runs tests, lint and type check. For a task with a screen, Claude also adds or updates the Playwright specs in `e2e/` and runs `npm run e2e`.
5. Independent review: ask Claude to start a review subagent that only gets the task's requirement(s) from `docs/requirements.md`, `CLAUDE.md` and the changed files, not the build discussion. It checks: all acceptance criteria and edge cases are covered by code and tests; the build rules are followed; no security issues; nothing is built that the requirement doesn't ask for. Fix the findings you agree with.
6. Security review (only for tasks that touch security: tokens, database, API routes and input validation, secrets, providers, deployment, anything sent to an AI or other outside service): ask Claude to run the `security-review` skill on the changes. Fix the findings you agree with.
7. Check it yourself: `npm test` green; test names match the acceptance criteria; the task's own check from section 3b; changed files read, and Claude explains them in plain language. Any file outside the task's scope is a warning sign.
8. Did the behaviour change compared with `requirements.md`? Then update the requirement first (build rules §14.7).
9. Update the status in this file, commit, push. Then the next task.

### Definition of done (every task)

- The acceptance criteria of the named requirement(s) are met
- Tests added and passing; lint and type check pass
- For a task with a screen: Playwright specs added or updated, and `npm run e2e` passes
- No secrets in the code; `.env` files not committed
- `requirements.md` updated if behaviour changed (with approval)
- Status in this file updated
- You can explain what the code does

### Keeping it simple (no over-engineering)

- Build only what the task's requirement asks. Anything else goes to the "If time allows" list.
- No new library, layer or abstraction without asking.
- No interface or base class until there is a second real use.
- Keep tasks small enough to review in one sitting.
- Your strongest control is the review step: delete extra items from the plan before approving.

### Parallel work

One task at a time is the default. Tasks marked **∥** can run side by side in two Claude Code sessions, each in its own Git worktree (a separate copy of the project folder). Never more than two at once.

### Commits

Small commits, message format: `task 4: add places provider (REQ-2.3)`.

---

## 2. Status legend

⬜ To do · 🔄 In progress · ✅ Done · ✂️ Cut

---

## 3. Tasks

### Week 1: Plan B engine (no screens; tested with tests, scripts and curl)

| # | Task | Requirement | Done when | Hours | ∥ | Status |
|---|---|---|---|---|---|---|
| 1 | Repo, tooling, CLAUDE.md | Build rules | Next.js app runs locally; private GitHub repo; lint, Prettier, type check, Vitest, Git hooks and GitHub Actions run green; docs in `docs/`; folder structure from build rules §3 | 6 | | ✅ |
| 2 | Data shapes | Glossary, C-G9 | Zod schemas + types for `Trip`, `Activity`, `Situation`, `Option` in `src/shared/`, with tests | 4 | | ✅ |
| 3 | Plan B engine with fake data + the four checks | REQ-2.3, 2.4 | `getPlanB(situation)` returns 2–3 options from fake providers; each check is a separate tested function, incl. the edge cases of REQ-2.4 | 10 | | ✅ |
| 4 | Google Places + Routes | REQ-2.3, C-G6 | `providers/places.ts` and `routes.ts` return real candidates with travel times; pre-filter before routing; one route matrix call; candidates de-duplicated by place ID when several searches are merged; destination search ready for the form; structured logging with enter/exit tracing and a request ID (no keys, coordinates or content in logs); MVP travel times are walking times (decision 23); places with unknown hours AND unknown category, and generic area records (name = the town in its own address), are left out (decision 25); Bored, Traffic and free text also search historical places, tourist attractions and parks, filed as `historical`, `attraction`, `park` (decision 26); a place with an adult-only type next to its main type is adult-only for children, cafés and restaurants with a side bar excepted (decision 27) | 10 | ∥ 5 | ✅ |
| 5 | Weather (Open-Meteo) | REQ-3.2 | `providers/weather.ts` returns hourly weather 07:00–22:00; cached 30 min; "Weather unavailable" fallback | 4 | ∥ 4 | ✅ |
| 6 | Rule-based picker | REQ-2.3 | `pickOptions(situation, candidates)` in `src/server/planb/` chooses 2–3 options from the candidates that passed the checks: preferred categories from the REQ-2.3 disruption rules first (Bored and Traffic also prefer historical places, tourist attractions and parks, decision 26), then shortest travel time. It writes a fact-based hint (e.g. "Indoor · 12 min away · open until 18:00"). Tested; a script runs a real Plan B for a sample Heidelberg situation in under 60 s | 3 | | ✅ |

**Before task 4:** Google Cloud project with Places API (New) + Routes API, billing and a budget alert.

### Week 2: Screens

| # | Task | Requirement | Done when | Hours | ∥ | Status |
|---|---|---|---|---|---|---|
| 7 | Local database + saving a trip | REQ-4.1, database rules §6 | Supabase CLI running in Docker; Drizzle schema (trips and activities, incl. optional `accommodation` and `deleteAfter`) and migrations incl. row-level security and check constraints; `POST /api/v1/trips` creates an owner token and a share token derived from it (only hashes stored); `GET /api/v1/trips/{ownerToken}` returns the trip, `deleteAfter` and the share token; security headers on all `/api/v1` responses; tested with curl | 8 | ∥ 8 | ✅ |
| 8 | Landing page | REQ-1.1 | Texts, 3 steps, "Start a trip", footer with Privacy link; works at 390 px and laptop width | 3 | ∥ 7 | ✅ |
| 9 | Create trip form + owner link | REQ-1.4, 4.1 | Form with validation and destination search (with the note "what you type is sent to Google", REQ-1.4); "Trip saved" dialog with Copy link and Email it to me; no text box yet | 10 | | ✅ |
| 10 | Trip overview, daily view, tab bar | REQ-1.5, 3.1, 1.7, 3.2 | Day cards, daily view with weather and "Rain likely", tab bar (owner: 4 tabs), Today greyed out outside trip dates. Split into 10a weather API (built), 10b tab bar (done), 10c overview (done; in 10d its day cards changed to show only the number of activities), 10d daily view (done) | 8 | | ✅ |
| 11 | Plan B screens + accept + events | REQ-2.1, 2.3, 2.6 (basic) | "Change of plan?" → reasons → location → option cards with check badges → Choose this → confirm → activity replaced or added, marked "Plan B", toast; request and accept events logged. Location sentence says the location is sent to Google and the weather provider; travel times are shown as walking times with a note that public transport is not included yet (REQ-2.1, 2.3, decisions 23, 24). One automated end-to-end test (Playwright) of the main flow create trip → rain Plan B → Choose this, against fake providers, so it costs nothing (Playwright is a new package: ask first). Also: create the `plan_b_requests`, `options` and `events` tables (with row-level security, no policies); decide O1 (anonymous trip ID) first; add rate limiting (F5). **Split into 11a Plan B request (backend: tables, `POST …/plan-b`, events, F8; ✅ done), 11b rate limiting (F5; 🔄 built on branch `task-11b-rate-limiting`, waiting for the owner's approval), 11c accept (`POST /api/v1/plan-b/{requestId}/accept`, F11; 🔄 pull request #33 open on branch `task-11c-plan-b-accept` (reviewed twice, PR review fixes pushed), waiting for the owner's review and merge; owner token in the `Authorization: Bearer` header; the traveller can change the choice within a Plan B session (REQ-2.6, decision #39): the same activity row is changed, nothing is added twice; day and time from the caller's `now`; migrations 0009 and 0010 add `plan_b_requests.affected_activity_id`, `accepted_option_id` and `accepted_activity_id`). **11d/11e must keep the earlier sets of options so the traveller can go back, and send the request ID and option ID of the card that was tapped; "Show other options" stays usable after a choice**, 11d screens (sheet, cards, states; 🔄 built on branch `task-11d-plan-b-screens`, waiting for review and the owner's approval: pop-up with reasons, free text, location step, option cards with "Choose this" shown but disabled, earlier sets, all error states; `e2e/plan-b-sheet.spec.ts` with the Plan B API mocked; ✅ merged as PR #35), 11e confirm, toast, "Plan B for rain" (F23) and the Playwright flow (🔄 built on branch `task-11e-plan-b-confirm`, waiting for review and the owner's approval: "Choose this" → confirmation → real accept → pop-up closes, the trip reloads quietly, the activity shows "Plan B", toast for 4 s; accept errors (offline, trip gone, outside the dates, invalid request) keep the pop-up open with a message; "Plan B for rain" button on the owner link (one tap, device location only when already allowed, otherwise the destination, silently); a reason tap skips the location step when location is already allowed (B-27, requirements v1.24); the waiting state then says where the location goes (decision 24); pop-up without title and intro; white cards like Create trip on the overview and the daily view, whiter labels; `e2e/plan-b-flow.spec.ts` with the request mocked and the accept real against the local database). **11e also does two things the owner asked for on 23 Dec 2026: (1) make all labels a bit whiter and clearer throughout the app (more contrast, bolder text on the photo backgrounds, forms and tab bar included); (2) remove the "Change of plan?" title and the "Tap a reason and we'll find your Plan B." line from the Plan B pop-up (the reasons start the pop-up); (3) restyle the trip overview and the daily view like the Create trip screen: white cards and white labels (same look as its form cards)** Backlog items planned for 11e: B-20, B-22, B-23, B-24, B-25, B-28, and B-27 (a decision first)** Decisions (22 Dec 2026): O1 = a separate random anonymous trip ID on the trip, no foreign key, so events outlive the trip; Plan B works on trip days only (REQ-2.1, decision #37); "Show other options" excludes places by place ID (`Situation.excludedPlaceIds`, renamed from the unused `excludedOptionIds`); the Playwright test mocks the Plan B API in the browser (no fake-provider flag); the Plan B route itself is behind the server flag `PLAN_B_ENABLED` (off by default, CLAUDE.md §15.1; `.env.local` and the e2e dev server in `playwright.config.ts` must set it to `true` from 11d on. **11d must show the Plan B rate-limit message**: a 429 with code `rate_limited` (`ApiClientError`, message "You've tried Plan B a lot just now. Please wait a few minutes and try again.") is shown in the sheet as a message only, the button stays enabled (decided in 11b; the countdown is follow-up F30; 11b; the places search in the trip form already shows its own message)) | 10 | | 🔄 |
| 12 | Vercel deployment | Tech stack §8 | Supabase cloud project (Frankfurt) with migrations applied; env variables set; region Frankfurt; a demo trip works end to end on the live URL; the same end-to-end flow runs once against the live URL as a smoke test. Set ALL production variables in Vercel (Production, no `NEXT_PUBLIC_` prefix, never in Git; names are in `.env.example`): `DATABASE_URL` (Supabase session pooler string, never the direct one), `SHARE_TOKEN_SECRET` (a NEW value from `openssl rand -base64 32`, copy kept in a password manager), `GOOGLE_MAPS_API_KEY`, `LOG_LEVEL` (info). **Checklist item: `PLAN_B_ENABLED` (names in `.env.example`) stays unset in Vercel (Plan B off, the route answers 404) until the owner decides to switch Plan B on** (after rate limiting 11b, the location disclosure and the screens 11d/11e); then set it to exactly `true` in Vercel Production and redeploy (Vercel applies changed variables to new deployments only). Forgetting it makes Plan B look broken on the live site, so the smoke test checks it explicitly. The smoke test also opens the live owner link and checks that a share token comes back. **Also set `RATE_LIMIT_SECRET` in Production AND in Preview (a preview without it answers 500 on the place picker; preview deployments also need migrations 0007 and 0008 on whichever database they use) (NEW value from `openssl rand -base64 32`; without it the places search answers 500) and decide the two optional overrides `RATE_LIMIT_PLAN_B_MAX` / `RATE_LIMIT_PLACES_MAX` for the review and demo period (defaults 10 per trip per 10 min and 60 per caller per min; follow-up F29)**. **Also: turn on branch protection on `main` in GitHub (require the CI check to pass before a pull request can be merged, so a red CI cannot be merged and Vercel only deploys what passed). Write a short deploy runbook (`docs/deploy.md`): apply new migrations to the cloud database FIRST (`npm run db:migrate` with the session pooler string; migrations are add-only, CLAUDE.md §15.3), then merge; how to roll back the app on Vercel (CLAUDE.md §15.2); a failed migration means do not merge** **Reminders from task 11e (23 Dec 2026):** (1) set `RATE_LIMIT_SECRET` in Vercel with a NEW value (different from local); (2) decide the rate-limit overrides `RATE_LIMIT_PLAN_B_MAX` / `RATE_LIMIT_PLACES_MAX` for the review and demo period; (3) leave `PLAN_B_ENABLED` unset until the owner switches Plan B on; (4) hand check still pending from 11d/11e: a real Plan B with real Google and real geolocation on a phone (location step, "Use my location", location already allowed, "Plan B for rain"; costs Google money)** | 3 | | ⬜ |

### Week 3: Complete and demo

| # | Task | Requirement | Done when | Hours | ∥ | Status |
|---|---|---|---|---|---|---|
| 13 | Free text + refresh | REQ-2.2, 2.5 | Free text alone or with a reason; "Show other options" excludes shown options, max 3 refreshes. Until week 4+, free text is treated as a general request (REQ-2.2 edge case): it is kept, but the options are picked as for Bored (max 30 min) | 4 | | ⬜ |
| 14 | Share link | REQ-4.2, 1.7 | Share tab; companion view with "View only" banner and 2 tabs; no owner actions. When `shareToken` is null (secret changed or lost) the Share tab says the link is unavailable and offers "Create a new share link" (a deliberate owner action that stores a new hash; endpoint and requirement text proposed at task 14) | 4 | ∥ 15 | ⬜ |
| 15 | Privacy page + manual deletion | REQ-4.3, 4.5 | Privacy page listing every outside service and exactly what is sent to it (REQ-4.3, decision 24); **also says that a hashed (not raw) IP address of the caller is kept briefly for the places search rate limit (a one-minute window, removed by a cleanup that runs while the app is in use). Do not promise an exact deletion time until backlog item B-2 is fixed (11b)**; Settings tab with "Delete trip"; deleted links show "This trip doesn't exist or was deleted" | 4 | ∥ 14 | ⬜ |
| 16 | Hardening + demo rehearsal | All | Full flow checked at phone and laptop width (as end-to-end tests where they exist); security checklist (section 6) done; code and security review; demo trip and demo script ready; rehearsed | 6 | | ⬜ |

**Must-haves: about 97 hours.** Week 3 is lighter on purpose, as a buffer.

### Week 4+: AI features (after the 2 Jan demo)

| # | Task | Requirement | Done when | Hours | Status |
|---|---|---|---|---|---|
| A1 | AI picker | REQ-2.3, AI rules §8 | `providers/ai.ts` (Haiku via Vercel AI SDK); answer validated with Zod, one retry, unknown IDs dropped, 20 s timeout. It replaces the rule-based picker behind a server-side on/off flag (build rules §15), so the rule-based picker stays as fallback | 6 | ⬜ |
| A2 | AI handles free text | REQ-2.2, 2.3 | Free text is read by the AI and used to choose categories, instead of the general-request rule from task 13 | 3 | ⬜ |
| C5 | Paste a plan, AI fills the form | REQ-1.2, 1.3 | Moved here from "If time allows" | 6 | ⬜ |

**Before A1:** Anthropic API key with a spending limit.

**Before A1 and C5: AI data check** (nothing leaves the app for an AI provider until this is done)

- **What the AI receives:** only candidate names, categories, travel minutes, the disruption type and the group's composition (adults, children's ages). No coordinates, no dates, no tokens or trip IDs.
- **Free text and pasted text (A2, C5):** a notice in the UI ("Don't enter names or contact details"), the existing length limits, and rule-based removal of emails, phone numbers and long number sequences before sending. For C5 the user reviews what was extracted.
- **Providers:** a data processing agreement with Anthropic; check the current terms on retention, training use and region. The same for Google Places and Routes.
- **Privacy page (REQ-4.3):** names the AI provider and Google as processors, and says what is kept and for how long.
- **Logging:** model, prompt version, duration and success only, never content (build rules §8.7).
- **Lawful basis:** decide between consent and legitimate interest, and get a legal check before real travellers use the app.
- **Tests:** a test that the AI request contains none of the forbidden fields, and a test that the filter removes emails and phone numbers.

### If time allows (cut in this order, first to last)

| # | Task | Requirement | Hours | Status |
|---|---|---|---|---|
| C1 | "Already planned", move, free slot | REQ-2.3, 2.6, 3.1 | 5 | ⬜ |
| C2 | "Plan B for rain" one-tap button (built in task 11e as follow-up F23; status follows 11e) | REQ-2.1 | 2 | 🔄 |
| C3 | Automatic deletion (opt-in) + Supabase Cron (only the pg_cron job: `deleteAfter` is already stored by task 7) | REQ-4.4 | 4 | ⬜ |
| C4 | Edit trip. **Must update activities by ID** (change the existing rows, never delete and re-insert them), so stored Plan B requests keep valid activity IDs (`plan_b_requests.affected_activity_id`, `accepted_activity_id`; reminder from task 11e) | REQ-1.6 | 5 | ⬜ |

C3 (automatic deletion) is required before real travellers use the app, even if it's cut for the demo.

---

## 3b. How to check each task

| # | How to check |
|---|---|
| 1 | `npm run dev` opens the start page; `npm test`, lint and type check pass; a commit runs the hooks; GitHub Actions is green after a push |
| 2 | `npm test`: a valid sample trip is accepted; invalid ones are rejected (end date before start date, 0 adults, trip over 14 days) |
| 3 | `npm test`: one test per check and per REQ-2.4 edge case. The try-it script prints 2–3 options from fake data; at 21:30 there are fewer or none |
| 4 | `.env.local` holds the key; try-it script with real places for Heidelberg (`LOG_LEVEL=debug` shows enter/exit per file): check two places in Google Maps; travel times plausible; Google Cloud console shows one route matrix call per Plan B |
| 5 | Script prints tomorrow's hourly weather for Heidelberg; compare with a weather app; with a broken connection you get "Weather unavailable" |
| 6 | `npm test`: preferred categories come first, then shortest travel time; 2–3 options; the hint matches the option's facts. Script runs a full Plan B in under 60 s (time shown); try rain, tired and 21:30 |
| 7 | With `npm run dev` + curl: create a trip → token returned; read it back; wrong token → "not found"; missing destination → clear error; the local Supabase dashboard shows only token hashes |
| 8 | Browser at phone width (developer tools) and laptop width; texts match REQ-1.1; "Start a trip" opens Create trip |
| 9 | Wrong inputs show the REQ-1.4 messages; save → "Trip saved" dialog; copy the link, open it in a new tab → trip loads |
| 10 | Open a saved trip: day cards, daily view, weather, tab bar; a trip that includes today vs one that doesn't → Today usable vs greyed out |
| 11a | With `npm run dev` + curl (no Google calls): a day outside the trip → 400 `outside_trip_dates`; unknown token → 404; free text with no text → 400 field message; `npm test`: request, options and one anonymous event saved, refresh excludes shown places and stops after 3, trip deletion keeps the events, engine log lines carry the route's request ID (F8). A real Plan B through the route needs Google (`GOOGLE_MAPS_API_KEY`, costs money) |
| 11 | Full flow: Change of plan? → Rain → options → Choose this → Confirm → activity marked "Plan B", toast; the events table has request and accept rows without trip content |
| 12 | Same flow on the live Vercel URL, on laptop and phone. `PLAN_B_ENABLED` checklist item: with it unset, `POST /api/v1/trips/{token}/plan-b` answers 404 and the app shows Plan B as unavailable; after setting it to `true` and redeploying, the Plan B flow works on the live URL. Hand check on a phone with real Google and real geolocation (pending since 11d): location step, "Use my location", location already allowed (no location step), "Plan B for rain", Choose this → Confirm |
| 13 | Text only (general options), text + reason, empty text → message; refresh 3 times → "That's all we found nearby" |
| 14 | "View as companion": View only banner, 2 tabs, no Plan B or edit; owner accepts a Plan B → companion reloads and sees it |
| 15 | Privacy page from the footer lists Google (location, place searches, destination text) and the weather provider with what each receives; delete a trip → message; old owner and share links → "doesn't exist or was deleted" |
| 16 | Run the demo script start to finish twice without help; security checklist ticked |

---

## 4. Task 1 in detail: creating the repo

1. Install Git, Node.js (current LTS), VS Code with the Claude Code extension. (Docker Desktop and the Supabase CLI are needed from task 7.)
2. Create the app: `npx create-next-app@latest lets-go` (TypeScript, Tailwind, ESLint, App Router, `src/` folder).
3. Create a **private** GitHub repo and push the first version. It can be made public later; the whole history becomes public then, so secrets must never be committed.
4. Add the documents (section 5) and `CLAUDE.md`.
5. Add Prettier, Vitest, Husky + lint-staged, the GitHub Actions workflow, shadcn/ui.
6. Create the folder structure from build rules §3 (empty folders with a short README where useful).
7. Check `.gitignore` covers `.env*` (except `.env.example`) and `node_modules/`.
8. Commit, push, check that GitHub Actions runs green.

Each library is added in the task that first needs it (e.g. Drizzle in task 7, AI SDK in week 4+).

---

## 5. Documents in the repo

| File | Purpose |
|---|---|
| `CLAUDE.md` | Build rules (`06-LetsGo_Build_Rules.md`), read by Claude in every session |
| `README.md` | What the project is, how to run it |
| `docs/requirements.md` | The spec: what to build |
| `docs/user-flow.md` | Screens and flows |
| `docs/tech-stack.md` | Stack decisions and trade-offs |
| `docs/implementationplan.md` | This file: tasks and status |
| `.env.example` | Names of all environment variables, no values |
| `.gitignore` | Files Git must skip (`.env*`, `node_modules/`) |

Not in the repo: the technical handoff and the Word files (long background, some older ideas).

**To add to `CLAUDE.md` in task 1:** run commands (`npm run dev`, `npm test`, lint, type check), the task loop and definition of done from section 1, the commit format, and a pointer to this file.

---

## 6. Security checklist

| Risk | Protection |
|---|---|
| SQL injection | Drizzle queries only; never build SQL from text |
| Leaked keys (database, Google; Claude from week 4+) | `.env` files not committed; keys used only in `src/server/`; never `NEXT_PUBLIC_` for secrets |
| Bad input | Zod validation on every API request |
| Wrong access | Token check on every trip route, with tests (owner vs share) |
| Manipulated pasted text or AI output | Options only from real candidates (code picks them). From week 4+: AI answers validated with Zod; pasted text only after C5 |
| Personal data sent to the AI or Google | Only the fields needed; text filtered; processor agreements; privacy page (see the Week 4+ AI data check) |
| Browser access to Supabase | Row-level security on every table, no policies |
| Cost abuse of Google and AI endpoints | Budget alerts and spending limits (before task 4; AI limit before A1); the Plan B route is off by default (`PLAN_B_ENABLED`, task 12 checklist) until rate limiting (11b) and the screens are done |
| Vulnerable packages | `npm audit` in CI |

If a key ever reaches GitHub: replace the key; deleting the commit is not enough.

---

## 7. Tools

| Purpose | Tool |
|---|---|
| Coding | VS Code + Claude Code (plan mode for every task) |
| Task tracking | This file (status column) |
| Automated checks | Husky + lint-staged (pre-commit, pre-push), GitHub Actions |
| Code review | Independent review subagent (requirement + build rules only) + your own review of the changes + Claude Code's /review and /security-review |
| API testing without screens | curl, Vitest |
| Deployment | Vercel (task 12) |

---

## 8. Open points

| # | Topic | Decide by |
|---|---|---|
| O1 | **Decided 22 Dec 2026:** events carry `anonymous_trip_id`, a separate random ID stored on the trip (not a token, not derived from one), with no foreign key, so the events survive the trip's deletion and "50 trips with an accepted Plan B" can be counted. Built in 11a | Task 11a |
| O2 | Fill button label "Use my plan" or "Let's go!" (requirements Q1) | Week 4+ (C5) |
| O3 | Demo date | Now |
| O4 | **Retry of a refresh compares only the reason type.** A repeat of "Show other options" on options that were already refreshed returns the saved refresh when the reason type is the same, even if the retry sends another location or other free text (they are not stored, by the security review of 11a). In the planned screens this cannot happen (changing reason or location starts a new request), so only a hand-made request is affected. Decide: keep as is, or store a keyed hash of location + free text to compare them (more code, and a hash of coordinates is easy to guess back, which gives up part of the privacy gain). Not changed now | Before the share link or a second client (task 14), at the latest MVP 2 |

---

## 9. Follow-ups (found in reviews, not fixed yet)

Things found in code and pull request reviews that were left for later on purpose. Add new ones here when a review finds something that is not fixed in the same pull request.

| # | Follow-up | Found in | Do in |
|---|---|---|---|
| F1 | Opening hours carry no exact dates: the shared `Candidate.openingHoursToday` holds one clock window per day, so a place open from Sunday 09:00 to Monday 09:00 is cut at midnight (cautious, never open too early). Exact date-relative bounds need a new field on `Candidate` (a new name, so ask first) | PR #1 review | When it matters (MVP 2) |
| F2 | A place with a lunch break shorter than the travel limit is represented by one window and may be dropped | PR #1 review | MVP 2 |
| F3 | Picker: prefer places with known opening hours; rank `historical`, `park` and `attraction` for Bored, Traffic and Tired (decision 26) | Task 4 | Task 6 |
| F4 | UI wording: times are walking times (decision 23); open-air places with no hours (e.g. "Open-air, no opening hours"); tell the user what is sent outside the app (decision 24). Done in task 9: the Google note under the destination and activity place boxes; still open: the notes in the Plan B screens (task 11) and the privacy page (task 15) | Task 4 | Tasks 11, 15 |
| F5 | Rate limiting per token on the route handlers, so the Google calls cannot be abused. Also covers the public `GET /api/v1/places/search` (no token, so limit per caller; concurrent identical searches each call Google) | Task 4 security review, task 9a review | Task 11b (built; 🔄 until the owner approves): table `rate_limits` (migrations 0007, 0008), `src/server/ratelimit/`, Plan B 10 per trip per 10 min, places search 60 per caller per min, 429 `rate_limited` + `Retry-After` |
| F6 | Public-transport routing next to walking; shopping streets (Google has no type for them); a real business named exactly like its own town or district is dropped by the area rule (decision 25); a "walk around" option for districts | Task 4 | MVP 2 |
| F7 | Weekday maths is wrong for dates before 1970; concurrent identical searches both call Google | PR #1 review | Not planned (no real effect) |
| F8 | Request ID on engine log lines. Done in 11a: the route runs the whole request inside `withRequestId`, with a test; the accept route does the same in 11c | Task 6 review | Done |
| F9 | Bored: REQ-2.3 says "a category different from the affected or last activity"; the rule-based picker does not look at the affected activity | Task 6 review | AI picker (week 4+) or MVP 2 |
| F10 | Sick: "go back to the accommodation" (REQ-2.3) needs a new optional trip field for where the group stays (form field, privacy text because the address goes to Google, `src/shared/` name to be agreed), then the picker offers it as an option when it is close | Task 6 | Decided 18 Dec 2026: optional trip field plus a "go back" option for Sick; field name `accommodation` agreed in task 7; form in task 9 |
| F11 | `isOfferedFor` (`planb/restrictedCategories.ts`: clinic for Sick only, Sick allow-list) must also be applied by the accept route and by the AI picker, or a clinic could reach other reasons | Task 6 review | Accept route: built in 11c (🔄, waiting for approval). Still open for the AI picker (week 4+) |
| F13 | Database tests in GitHub Actions. Done in PR #21 (Postgres container, migrations; `REQUIRE_DB` enforces it). Note: the nightly-deletion migration (pg_cron) needs a guard or a Supabase image there | Task 7 | Done (guard note: task 12) |
| F14 | Order of activities with the same day and time. Done in 10c (`orderActivities` in `src/lib/tripOverview.ts`, reused by the daily view). Ties use `localeCompare`, which can differ from a database collation (cosmetic) | Task 7 | Done |
| F15 | Layout with the site header, footer and tab bar. Done in 10b/10d: unused images deleted, tab bar fixed at the bottom on phones and under the header on laptop width. Three images (`castle-hill`, `snap-cafe-table`, `snap-castle-hill`) are still unused | Task 8 | Done |
| F16 | **Playwright is set up (22 Dec 2026, `npm run e2e`, folder `e2e/`): 19 tests (38 runs, 2 of them skipped by design because they only apply on phones) at phone and laptop width: landing page → Create trip form, `/trips/new` (F18 checks), unknown token, real trip opens, tab bar (position, clickable, 44 px, Today enabled / greyed out before / after, Share and Settings stubs, footer clear of the bar on phones), `?saved=1` dialog (Escape, Go to my trip, Back), offline error with Try again. Not in CI and not in the 80 % number yet (CI needs a Postgres container, the migrations and a Chromium install; the coverage decision is below).** The rest of this follow-up still stands for the scenarios not yet automated (place search, the Create trip form, 9c2 network checks). **Re-check every browser scenario with Playwright after task 11.** Re-checked after 11e (23 Dec 2026): the whole Plan B flow (pop-up, location step, option cards, refresh, choose, confirm, toast, "Plan B for rain", errors) and the daily view, overview, tab bar, trip page and "Trip saved" dialog are automated (80 tests, 160 runs, 2 of them skipped by design; one of them creates the trip through the Create trip screen). Still not automated: the place-search details (debounce, stale answers on Slow 3G, keys), the Create trip form (9c2 network checks, double-tap Save, field errors and focus) and the "Email it to me" `mailto:` link. Task 9 is marked done with its browser checks done by hand only in part, and the form hooks have no automated browser test (no jsdom by agreement). **When Playwright is in, decide how browser coverage is measured: either merge browser (V8) coverage into the 80 % number, or keep screens and browser hooks out of it (exclusions in `vitest.config.mts`) and rely on the Playwright scenario list. Deleting the exclusions alone would show the screens as untested, because Playwright runs do not feed the Vitest numbers.** **Every browser check is run again with Playwright, including all the ones already done by hand (9c1, 9d, 9c2), not only the ones skipped.** Scenarios to automate: place search (nothing under 3 characters, one request after about 300 ms, fast typing gives one request, an older answer never replaces a newer one on Slow 3G, pick closes the list, typing drops the pick, offline message, shortening the text clears the list, two boxes independent; keys: ArrowUp/Down, Enter, Escape, Tab away closes, focus/click/typing/ArrowDown reopens, disabled box shows no list); trip page and "Trip saved" dialog (`?saved=1` opens it only once the trip has loaded, Copy link then "Copied" and back to "Copy link", copied link has no `?saved=1`, "Email it to me" is a `mailto:` with subject and link, Go to my trip / Escape close it and remove `?saved=1`, Back does not bring the dialog back, invalid token shows "This trip doesn't exist or was deleted" with a link to the landing page, blocked API call shows the error and "Try again", loading state, phone and laptop width); Create trip form (9c2: double tap on Save on Slow 3G sends one request, inputs disabled while saving, errors appear only after the first Save, activity rules, server 400 issues on fields, offline message and retry, success lands on `/trips/<token>?saved=1`; an age typed but not added blocks Save with "Tap Add child to add this age"; past start date shows "These dates are in the past" and still saves; adults stepper limits; child chips and Enter in the Age box; day list disabled until dates are set; blocked-API error keeps typed values and retry works; exactly one POST on a double tap; cards readable at 390 px and laptop width; Save with an age typed but not added makes no `createTrip` call and focuses the Age box; the first invalid field gets focus after a failed Save; **all network checks (offline save, blocked API, Slow 3G double tap) must be real Playwright network tests: the local dev server stays reachable with Wi-Fi off, and DevTools Offline did not stop it**) | Tasks 9c1, 9d | After task 11 (Playwright), full flow in task 16 |
| F18 | `/trips/new` must show the Create trip form, not the trip not-found screen. Done: Playwright specs `e2e/landing-and-create.spec.ts` and `e2e/trip-page.spec.ts` (22 Dec 2026) | PR #17 review | Done |
| F17 | Moved to the backlog as B-18 (23 Dec 2026): Place search returns only the top match for a bare city name | Task 9c1 | See `docs/backlog.md` |
| F19 | **Weather for the share link (REQ-4.2).** `GET /api/v1/trips/{token}/weather` accepts the owner token only (task 10a): a share token gives 404. The share task must let the weather read resolve a share token, read-only and without owner actions, together with `GET /api/v1/shared/{shareToken}` and its page | PR #25 review | Share-link task (REQ-4.2) |
| F20 | Moved to the backlog as B-15 (23 Dec 2026): Daily view: "Today" uses the device's local date | Task 10b | See `docs/backlog.md` |
| F21 | Moved to the backlog as B-16 (23 Dec 2026): Daily view: opening hours, "walk to next" and photos on activity cards | Task 10d | See `docs/backlog.md` |
| F22 | **"Undo last change" on the daily view** (prototype). Goes together with REQ-2.6 (undo after accepting a Plan B) | Task 10d | With REQ-2.6 |
| F23 | **"Rain likely" becomes an action ("Rain likely. Plan B?").** In 10d it is a static badge; it should open the Plan B flow. **Built in 11e as the "Plan B for rain" button (owner link, trip day), requirements v1.24** | Task 10d | Task 11e (🔄 built, waiting for approval) |
| F24 | Moved to the backlog as B-19 (23 Dec 2026): Daily view: "Free slot (moved to [day])" | Task 10d review | See `docs/backlog.md` |
| F25 | Moved to the backlog as B-10 (23 Dec 2026): Plan B: unknown weather counts as "no rain" for parks (Tired) | PR #30 review | See `docs/backlog.md` |
| F26 | Moved to the backlog as B-11 (23 Dec 2026): Plan B: duplicate activities both skipped in the deadline | PR #30 review | See `docs/backlog.md` |
| F27 | Refreshes of the same Plan B request were not serialised. Fixed after the 11a review: one refresh per request (unique index, migration 0005), so a session is one chain. After PR #31: the same reason again gets the saved refresh, a different reason is refused (400) | Task 11a review | Done (11d sends the newest request ID) |
| F28 | Moved to the backlog as B-17 (23 Dec 2026): Plan B: 60-second limit and end-to-end cancellation | PR #31 review | See `docs/backlog.md` |
| F29 | Moved to the backlog as B-12 (23 Dec 2026): Rate limits loosened for the review/demo period | Task 11b grilling | See `docs/backlog.md` |
| F30 | Moved to the backlog as B-13 (23 Dec 2026): Countdown for the Plan B rate limit | Task 11b | See `docs/backlog.md` |
| F31 | Moved to the backlog as B-14 (23 Dec 2026): One shared wrapper for route error handling | Error handling review (23 Dec 2026) | See `docs/backlog.md` |
| F32 | **Continuous deployment pipeline (after the demo, its own task).** Task 12 deploys by hand once (Vercel's GitHub integration deploys the app; migrations are applied by hand before merging; branch protection and a runbook protect the flow). Full CD adds: (1) connect the repo to the Vercel project if task 12 did not (production from `main`, previews per pull request; previews need a database with the same migrations); (2) a GitHub Actions workflow on push to `main`: CI passes, then apply the migrations to the cloud database (`DATABASE_URL` session pooler string as a GitHub secret), then deploy; to guarantee that order, switch off Vercel's own auto-deploy and deploy from the workflow with the Vercel CLI (**asks first, CLAUDE.md §1: a new tool and new secrets: Vercel token and project IDs**); (3) an automatic smoke test against the live URL after each deploy (app up, a trip can be read, `PLAN_B_ENABLED` has the expected state; it must leave no test data in the production database); (4) the pipeline stops and reports when the migration or the smoke test fails; (5) rollback stays a Vercel rollback, the database is never rolled back (migrations are add-only, CLAUDE.md §15.3). About 1 day | Task 12 discussion | After the demo; needs the owner's approval of the Vercel CLI and the new secrets |

---

## Change log

| Date | Change |
|---|---|
| 16 Dec 2026 | v1.0: first version (Plan B engine first, own task list instead of OpenSpec, 16 tasks + 5 optional, Vercel in task 12) |
| 16 Dec 2026 | v1.1: "How to check" per task (section 3b); task loop steps 2 and 5 extended (step 5 is now step 7) |
| 17 Dec 2026 | v1.2: scope change, AI features move to week 4+ (after the 2 Jan demo); task 6 is now the rule-based picker; new section "Week 4+: AI features" (A1 AI picker behind a server flag, A2 AI free text, C5); task 13 note; security notes updated |
| 17 Dec 2026 | v1.3: independent review subagent added to the task loop (step 5) and tools |
| 17 Dec 2026 | v1.4: security review step added to the task loop (only for security-relevant tasks); AI data check added to Week 4+ and the security checklist |
| 18 Dec 2026 | v1.5: task 4 logging, walking-times note and place filter rules (decision 25); tasks 9, 11 and 15 tell the user what data is sent outside the app (REQ-4.3, decision 24) |
| 18 Dec 2026 | v1.6: end-to-end tests planned (one automated test after task 11, a live smoke test in task 12, full flow at phone and laptop width in task 16); `npm run check` |
| 18 Dec 2026 | v1.7: task 4 and task 6 notes: historical places, tourist attractions and parks for Bored and Traffic (decision 26) |
| 18 Dec 2026 | v1.8: task 4 note: mixed places with an adult-only type are excluded for children (decision 27) |
| 18 Dec 2026 | v1.9: new section 9 "Follow-ups" for things found in reviews and left for later |
| 20 Dec 2026 | v1.10: task 7 done-when, tasks 11, 12, 14 and C3 notes, O1 and F5 moved to task 11, new follow-ups F12 to F14 |
| 20 Dec 2026 | v1.11: follow-up F12 closed: the trip end date is capped at 30 Sep 9999 in `tripSchema` (PR #10 review) |
| 21 Dec 2026 | v1.12: follow-ups F16 (re-check all browser scenarios with Playwright after task 11) and F17 (place search returns one city for a bare name) |
| 21 Dec 2026 | v1.13: task 9 marked done; F16 says every browser check, including the hand-checked ones, is repeated with Playwright; follow-ups F4, F14 and F15 updated |
| 21 Dec 2026 | v1.14: coverage rule (80 %, CLAUDE.md v2.7), CI runs the database tests and the build, F13 done, F16 says how browser coverage is measured once Playwright exists |
| 21 Dec 2026 | v1.15: CI scans the Git history for secrets (gitleaks), `npm audit` gate for shipped packages, dependabot (CLAUDE.md v2.8) |
| 21 Dec 2026 | v1.16: review follow-ups: `REQUIRE_DB` makes CI fail when the database tests would be skipped, coverage exclusions listed by file name, pre-commit `set -e`, CI docs wording (CLAUDE.md v2.9) |
| 22 Dec 2026 | v1.17: task 10 split into 10a–10d; follow-up F19 (weather for the share link is left to the share task) |
| 22 Dec 2026 | v1.18: task 10b (tab bar, trip layout, Share and Settings stubs, unused images removed); follow-up F20 ("Today" is the device date) |
| 22 Dec 2026 | v1.20: task 10b marked done; task 10c done (trip overview with day cards, "Open today", disabled "Edit trip"; F14 ordering built) |
| 22 Dec 2026 | v1.21: task 10d done, so task 10 is done (daily view with hourly weather, activity timeline, "Rain likely", "Now" marker, Previous/Next; overview day cards show the number of activities); follow-ups F21–F26 |
| 22 Dec 2026 | v1.19: Playwright browser tests set up (`e2e/`, `npm run e2e`); F16 updated; not in CI yet (CLAUDE.md v2.10); task loop and definition of done: Playwright specs for tasks with a screen; `.vercelignore` keeps `e2e/` out of deploys |
| 22 Dec 2026 | v1.22: task 11 split into 11a–11e (11a done: Plan B tables, `POST /api/v1/trips/{token}/plan-b`, anonymous events, rename `excludedOptionIds` → `excludedPlaceIds`); O1 decided; Plan B works on trip days only (requirements v1.18, decision #37); F5, F8, F11 and F23 assigned to their parts |
| 23 Dec 2026 | v1.23: PR #31 review fixes: Plan B route behind `PLAN_B_ENABLED` (off by default), `getPlanB` traced, "Already planned" prefers the next match from now, a trip deleted mid-request gives 404 |
| 23 Dec 2026 | v1.24: PR #31 review fixes, part 2: a repeated refresh with the same reason gets the saved answer (F27 refined), events list the option IDs shown (`events.option_ids`, `options.position`, migration 0006), 60-second rule recorded as later-release follow-up F28 |
| 23 Dec 2026 | v1.25: open point O4 (retry compares only the reason type, decision pending); `PLAN_B_ENABLED` made an explicit task 12 checklist item, with its check in 3b and a line in the security checklist |
| 23 Dec 2026 | v1.26: REQ-2.3 60-second rule marked later release (requirements v1.19, decision #38); F28 updated |
| 23 Dec 2026 | v1.27: task 11b built (rate limiting F5): `rate_limits` table, optional limit overrides and `RATE_LIMIT_SECRET` (task 12 checklist), privacy page note (task 15), new follow-ups F29 and F30; backlog `docs/backlog.md` started with items B-1 and B-2 from the PR #32 review |
| 23 Dec 2026 | v1.29: task 11c built (Plan B accept, F11): `POST /api/v1/plan-b/{requestId}/accept` with the owner token in the Authorization header; requirements v1.20 / decision #39: the traveller can change the choice within a Plan B session (same activity row changed by ID, nothing added twice, original not restored); session state on the first request of the refresh chain (migrations 0009, 0010); anonymous `plan_b_accepted` event per choice in the same transaction; review findings: B-3 fixed, B-4 (`now.day` vs the request's day) in `docs/backlog.md` |
| 23 Dec 2026 | v1.30: task 11c PR review fixes: "Show other options" after a choice reads the session's activity by ID (a refresh ignores the caller's copy of the affected activity); the first choice replaces the session's activity, not the tapped request's; accept answers "This trip no longer exists" when the trip is deleted between steps; requirements v1.21 (choosing the same option after its activity was deleted adds it again); backlog B-8 (copied chain walk) and B-9 (open decision: Docker containerisation) |
| 23 Dec 2026 | v1.31: task 12 gets two lines: branch protection on `main` requiring the CI check, and a short deploy runbook (migrate first, then merge; rollback). Full continuous deployment (migrations and deploy from a pipeline, automatic smoke test) is not in the MVP |
| 23 Dec 2026 | v1.32: follow-up F32 (continuous deployment pipeline, after the demo) |
| 23 Dec 2026 | v1.33: task 11c PR review fixes, part 2: a refresh before any choice works like a first request again (named activity checked, else the next upcoming one; REQ-2.1); only after a choice does it keep the chosen row by ID and ignore the caller's copy; README, user-flow and test names updated; a deterministic test for "trip deleted between steps" |
| 23 Dec 2026 | v1.34: task 11c status: pull request #33 open, two review rounds and two PR review rounds handled; waiting for the owner's merge (status stays 🔄 until approved) |
| 23 Dec 2026 | v1.35: follow-ups marked "Later release" (F25, F26, F29, F30, F31) moved to `docs/backlog.md` as B-10 to B-14; short pointer rows stay in section 9 |
| 23 Dec 2026 | v1.36: follow-ups F20, F21 and F28 ("Future release") moved to `docs/backlog.md` as B-15 to B-17 |
| 23 Dec 2026 | v1.37: follow-ups F17 and F24 moved to `docs/backlog.md` as B-18 and B-19 |
| 23 Dec 2026 | v1.38: completed follow-ups F8, F13, F14, F15, F18 and F27 shortened to one line each |
| 23 Dec 2026 | v1.39: task 11d built (Plan B screens, `PLAN_B_ENABLED=true` for the e2e dev server); status stays 🔄 until approved |
| 23 Dec 2026 | v1.40: task 11d review fixes (way back to the options after "That's all", late device-location answer ignored, old error cleared when moving between sets); backlog B-20 and B-21 |
| 23 Dec 2026 | v1.41: task 11d review round 2 (P2/P3 findings): loading state for "Use my location", Try again after a failed refresh, "Where are you?" heading, "You were here today at [time]" (requirements v1.22, decision #40), Next up and the request agree, trip dates in the outside-dates message, test fixes |
| 23 Dec 2026 | v1.42: the Plan B button is renamed "Change of plan?" everywhere (requirements v1.23, decision #41); the Plan B pop-up gets the app's dark style and the reasons in two rows with icons; daily view made clearer (contrast, teal centred button) |
| 23 Dec 2026 | v1.43: 11e gets two owner requests: whiter and clearer labels throughout the app, and no title/intro line in the Plan B pop-up |
| 23 Dec 2026 | v1.44: 11e gets a third owner request: trip overview and daily view styled like the Create trip screen (white cards and labels) |
| 23 Dec 2026 | v1.45: PR #35 review findings added to the backlog (B-22 to B-28); none blocks the app |
| 23 Dec 2026 | v1.46: backlog items B-20, B-22 to B-25, B-27 and B-28 are planned for 11e |
| 23 Dec 2026 | v1.47: 11e built (confirm, toast, "Plan B for rain", B-27 decision, style requests a-c, B-20, B-22 to B-25, B-28); requirements v1.24; F16 re-checked; F23 built |
| 23 Dec 2026 | v1.48: reminders from 11e added: C4 updates activities by ID; task 12 gets RATE_LIMIT_SECRET, the rate-limit overrides, PLAN_B_ENABLED unset and the phone hand check with real Google and geolocation; C2 built in 11e |
| 23 Dec 2026 | v1.49: 11e code-review fixes (toast when the day cannot be reloaded, REQ-3.2 wording, confirmation title, shared error cases, `TripDates`, browser test from the Create trip screen); requirements v1.25; backlog B-29 |
| 23 Dec 2026 | v1.50: PR #36 review fixes in 11e (Change location after a choice, newest reload only, location sentence on Try again, focus and Escape around the confirmation, 404 on accept checked against the trip, refresh test asserts the request ID); backlog B-31 |
| 23 Dec 2026 | v1.51: "Change of plan?" only on today's page (later trip day disabled with a pointer to Edit trip, past day without the button); requirements v1.26 |
