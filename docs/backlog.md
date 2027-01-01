# Backlog (features, known problems and small improvements)

Two kinds of items: **features** (`F<number>`, planned feature work and follow-ups, first section) and **problems** (`B-<number>`, things found in reviews that are real but not fixed now: rare, harmless or waiting on another task; second section). Tasks and their status stay in `docs/implementationplan.md`.

**Rules**

- One row per item, ID `F<number>` or `B-<number>`, never reused. Status of a B-item: `open`, `in progress`, `fixed` (with the PR) or `accepted` (with the reason); of an F-item: `open`, `🔄 in progress`, `done` (with the PR or task) or `moved (B-<number>)`.
- Say where it was found, what goes wrong, how likely it is, and the proposed fix.
- A task that fixes an item names it in its PR text and sets the status here. Do not delete closed items.
- Add an item only after the owner agrees not to fix it in the current task (CLAUDE.md §14.8).

## Features (F-items)

Planned feature work and follow-ups found in reviews and left for later on purpose (moved here from `docs/implementationplan.md` section 9 on 25 Dec 2026; the F numbers stay the same, so older references still work). Add a new idea or follow-up here as the next `F<number>`. Status: `open`, `🔄 in progress`, `done` (with the PR or task), or `moved (B-<number>)` when it turned out to be a problem item below.

| # | Follow-up | Found in | Do in | Status |
|---|---|---|---|---|
| F1 | Opening hours carry no exact dates: the shared `Candidate.openingHoursToday` holds one clock window per day, so a place open from Sunday 09:00 to Monday 09:00 is cut at midnight (cautious, never open too early). Exact date-relative bounds need a new field on `Candidate` (a new name, so ask first) | PR #1 review | When it matters (MVP 2) | open |
| F2 | A place with a lunch break shorter than the travel limit is represented by one window and may be dropped | PR #1 review | MVP 2 | open |
| F3 | Picker: prefer places with known opening hours; rank `historical`, `park` and `attraction` for Bored, Traffic and Tired (decision 26) | Task 4 | Task 6 | open |
| F4 | UI wording: times are walking times (decision 23); open-air places with no hours (e.g. "Open-air, no opening hours"); tell the user what is sent outside the app (decision 24). Done in task 9: the Google note under the destination and activity place boxes; still open: the notes in the Plan B screens (task 11) and the privacy page (task 15) | Task 4 | Tasks 11, 15 | open |
| F5 | Rate limiting per token on the route handlers, so the Google calls cannot be abused. Also covers the public `GET /api/v1/places/search` (no token, so limit per caller; concurrent identical searches each call Google) | Task 4 security review, task 9a review | Task 11b (✅ PR #32): table `rate_limits` (migrations 0007, 0008), `src/server/ratelimit/`, Plan B 10 per trip per 10 min, places search 60 per caller per min, 429 `rate_limited` + `Retry-After` | done |
| F6 | Public-transport routing next to walking; shopping streets (Google has no type for them); a real business named exactly like its own town or district is dropped by the area rule (decision 25); a "walk around" option for districts | Task 4 | MVP 2 | open |
| F7 | Weekday maths is wrong for dates before 1970; concurrent identical searches both call Google | PR #1 review | Not planned (no real effect) | open |
| F8 | Request ID on engine log lines. Done in 11a: the route runs the whole request inside `withRequestId`, with a test; the accept route does the same in 11c | Task 6 review | Done | done |
| F9 | Bored: REQ-2.3 says "a category different from the affected or last activity"; the rule-based picker does not look at the affected activity | Task 6 review | AI picker (week 4+) or MVP 2 | open |
| F10 | Sick: "go back to the accommodation" (REQ-2.3) needs a new optional trip field for where the group stays (form field, privacy text because the address goes to Google, `src/shared/` name to be agreed), then the picker offers it as an option when it is close | Task 6 | Decided 18 Dec 2026: optional trip field plus a "go back" option for Sick; field name `accommodation` agreed in task 7; form in task 9 | open |
| F11 | `isOfferedFor` (`planb/restrictedCategories.ts`: clinic for Sick only, Sick allow-list) must also be applied by the accept route and by the AI picker, or a clinic could reach other reasons | Task 6 review | Accept route: built in 11c (✅ PR #33). Still open for the AI picker (week 4+) | open |
| F13 | Database tests in GitHub Actions. Done in PR #21 (Postgres container, migrations; `REQUIRE_DB` enforces it). Note: the nightly-deletion migration (pg_cron) needs a guard or a Supabase image there | Task 7 | Done (guard note: C3) | done |
| F14 | Order of activities with the same day and time. Done in 10c (`orderActivities` in `src/lib/tripOverview.ts`, reused by the daily view). Ties use `localeCompare`, which can differ from a database collation (cosmetic) | Task 7 | Done | done |
| F15 | Layout with the site header, footer and tab bar. Done in 10b/10d: unused images deleted, tab bar fixed at the bottom on phones and under the header on laptop width. Three images (`castle-hill`, `snap-cafe-table`, `snap-castle-hill`) are still unused | Task 8 | Done | done |
| F16 | **Playwright is set up (22 Dec 2026, `npm run e2e`, folder `e2e/`): 19 tests (38 runs, 2 of them skipped by design because they only apply on phones) at phone and laptop width: landing page → Create trip form, `/trips/new` (F18 checks), unknown token, real trip opens, tab bar (position, clickable, 44 px, Today enabled / greyed out before / after, Share and Settings stubs, footer clear of the bar on phones), `?saved=1` dialog (Escape, Go to my trip, Back), offline error with Try again. Not in CI and not in the 80 % number yet (CI needs a Postgres container, the migrations and a Chromium install; the coverage decision is below).** The rest of this follow-up still stands for the scenarios not yet automated (place search, the Create trip form, 9c2 network checks). **Re-check every browser scenario with Playwright after task 11.** Re-checked after 11e (23 Dec 2026): the whole Plan B flow (pop-up, location step, option cards, refresh, choose, confirm, toast, "Plan B for rain", errors) and the daily view, overview, tab bar, trip page and "Trip saved" dialog are automated (80 tests, 160 runs, 2 of them skipped by design; one of them creates the trip through the Create trip screen). Still not automated: the place-search details (debounce, stale answers on Slow 3G, keys), the Create trip form (9c2 network checks, double-tap Save, field errors and focus) and the "Email it to me" `mailto:` link. Task 9 is marked done with its browser checks done by hand only in part, and the form hooks have no automated browser test (no jsdom by agreement). **When Playwright is in, decide how browser coverage is measured: either merge browser (V8) coverage into the 80 % number, or keep screens and browser hooks out of it (exclusions in `vitest.config.mts`) and rely on the Playwright scenario list. Deleting the exclusions alone would show the screens as untested, because Playwright runs do not feed the Vitest numbers.** **Every browser check is run again with Playwright, including all the ones already done by hand (9c1, 9d, 9c2), not only the ones skipped.** Scenarios to automate: place search (nothing under 3 characters, one request after about 300 ms, fast typing gives one request, an older answer never replaces a newer one on Slow 3G, pick closes the list, typing drops the pick, offline message, shortening the text clears the list, two boxes independent; keys: ArrowUp/Down, Enter, Escape, Tab away closes, focus/click/typing/ArrowDown reopens, disabled box shows no list); trip page and "Trip saved" dialog (`?saved=1` opens it only once the trip has loaded, Copy link then "Copied" and back to "Copy link", copied link has no `?saved=1`, "Email it to me" is a `mailto:` with subject and link, Go to my trip / Escape close it and remove `?saved=1`, Back does not bring the dialog back, invalid token shows "This trip doesn't exist or was deleted" with a link to the landing page, blocked API call shows the error and "Try again", loading state, phone and laptop width); Create trip form (9c2: double tap on Save on Slow 3G sends one request, inputs disabled while saving, errors appear only after the first Save, activity rules, server 400 issues on fields, offline message and retry, success lands on `/trips/<token>?saved=1`; an age typed but not added blocks Save with "Tap Add child to add this age"; past start date shows "These dates are in the past" and still saves; adults stepper limits; child chips and Enter in the Age box; day list disabled until dates are set; blocked-API error keeps typed values and retry works; exactly one POST on a double tap; cards readable at 390 px and laptop width; Save with an age typed but not added makes no `createTrip` call and focuses the Age box; the first invalid field gets focus after a failed Save; **all network checks (offline save, blocked API, Slow 3G double tap) must be real Playwright network tests: the local dev server stays reachable with Wi-Fi off, and DevTools Offline did not stop it**) | Tasks 9c1, 9d | After task 11 (Playwright), full flow in task 16 | open |
| F18 | `/trips/new` must show the Create trip form, not the trip not-found screen. Done: Playwright specs `e2e/landing-and-create.spec.ts` and `e2e/trip-page.spec.ts` (22 Dec 2026) | PR #17 review | Done | done |
| F17 | Moved to the backlog as B-18 (23 Dec 2026): Place search returns only the top match for a bare city name | Task 9c1 | See `docs/backlog.md` | moved (B-18) |
| F19 | **Weather for the share link (REQ-4.2).** `GET /api/v1/trips/{token}/weather` accepts the owner token only (task 10a): a share token gives 404. The share task must let the weather read resolve a share token, read-only and without owner actions, together with `GET /api/v1/shared/{shareToken}` and its page | PR #25 review | Share-link task (REQ-4.2) | open |
| F20 | Moved to the backlog as B-15 (23 Dec 2026): Daily view: "Today" uses the device's local date | Task 10b | See `docs/backlog.md` | moved (B-15) |
| F21 | Moved to the backlog as B-16 (23 Dec 2026): Daily view: opening hours, "walk to next" and photos on activity cards | Task 10d | See `docs/backlog.md` | moved (B-16) |
| F22 | **"Undo last change" on the daily view** (prototype). Goes together with REQ-2.6 (undo after accepting a Plan B) | Task 10d | With REQ-2.6 | open |
| F23 | **"Rain likely" becomes an action ("Rain likely. Plan B?").** In 10d it is a static badge; it should open the Plan B flow. **Built in 11e as the "Plan B for rain" button (owner link, trip day), requirements v1.24** | Task 10d | Task 11e (✅ PR #36) | done |
| F24 | Moved to the backlog as B-19 (23 Dec 2026): Daily view: "Free slot (moved to [day])" | Task 10d review | See `docs/backlog.md` | moved (B-19) |
| F25 | Moved to the backlog as B-10 (23 Dec 2026): Plan B: unknown weather counts as "no rain" for parks (Tired) | PR #30 review | See `docs/backlog.md` | moved (B-10) |
| F26 | Moved to the backlog as B-11 (23 Dec 2026): Plan B: duplicate activities both skipped in the deadline | PR #30 review | See `docs/backlog.md` | moved (B-11) |
| F27 | Refreshes of the same Plan B request were not serialised. Fixed after the 11a review: one refresh per request (unique index, migration 0005), so a session is one chain. After PR #31: the same reason again gets the saved refresh, a different reason is refused (400) | Task 11a review | Done (11d sends the newest request ID) | done |
| F28 | Moved to the backlog as B-17 (23 Dec 2026): Plan B: 60-second limit and end-to-end cancellation | PR #31 review | See `docs/backlog.md` | moved (B-17) |
| F29 | Moved to the backlog as B-12 (23 Dec 2026): Rate limits loosened for the review/demo period | Task 11b grilling | See `docs/backlog.md` | moved (B-12) |
| F30 | Moved to the backlog as B-13 (23 Dec 2026): Countdown for the Plan B rate limit | Task 11b | See `docs/backlog.md` | moved (B-13) |
| F31 | Moved to the backlog as B-14 (23 Dec 2026): One shared wrapper for route error handling | Error handling review (23 Dec 2026) | See `docs/backlog.md` | moved (B-14) |
| F32 | **Continuous deployment pipeline.** Decided 24 Dec 2026: Vercel auto-deploys the app (production from `main`, previews per PR); a GitHub Actions job applies the Drizzle migrations to the cloud database on push to `main`; the two-PR rule keeps the order safe. The Vercel CLI pipeline and Supabase's GitHub integration were considered and dropped (Drizzle stays) | Task 12 discussion | Planned as task 12f | done (task 12f) |
| F33 | **Health check + monitoring basics (was task 12g).** REQ-5.1 (new epic E5, decision 42): `GET /api/v1/health` (database `select 1` with a 5 s limit, 200 or 503 with only a status, no rate limit B-41), the daily GitHub Actions workflow `uptime.yml` on production (emails the owner on failure; Supabase activity and preview unchecked, B-42), runbook `docs/deploy.md` section 9 (health, uptime check, reading the Vercel logs); timed-out probe not cancelled → B-43. Branch `task-f33-health-check` | Task 12 scope (24 Dec 2026, owner's decision) | Done (PR #46) | done (PR #46) |
| F34 | **Plan B reasons dashboard.** Which disruption reasons people tap (rain, tired, sick, bored, traffic) and how often each ends in an accepted option: bars per reason with the accepted rate. Needs the reason stored on the anonymous events (new column, migration; requirement first) | F35 planning (25 Dec 2026, owner idea) | Later | open |
| F35 | **System dashboard** (REQ-5.2): `/system` page behind an owner key (server keeps only `ADMIN_KEY_HASH`), `GET /api/v1/admin/system`: database status and answer time, migrations applied, trips stored and due for deletion, 14-day bars of trips saved and Plan B requests, Plan B totals, configured rate limits. Counts only. Opens from a "System" link in the footer. Branch `task-f35-system-dashboard` | Owner learning task (25 Dec 2026) | Done (PR #47) | done (PR #47) |

---

## Problems (B-items)

| ID | Found in | Area | Status |
|---|---|---|---|
| B-1 | PR #32 review (task 11b) | Plan B refresh + rate limit | open |
| B-2 | PR #32 review (task 11b) | Rate-limit retention | open |
| B-3 | Review of task 11c | Plan B accept: repeat returns the wrong activity | fixed (task 11c rework) |
| B-4 | Review of task 11c | Plan B accept: `now.day` not tied to the request's day | open |
| B-5 | Re-review of task 11c | Plan B accept: `Bearer` scheme is case-sensitive | fixed (PR #49) |
| B-6 | Re-review of task 11c | Plan B accept: session-state queries not scoped by trip ID | open |
| B-7 | Re-review of task 11c | Plan B accept: a missing request in the chain splits the session | open |
| B-8 | PR #33 review (task 11c) | Refresh-chain walk and Postgres error unwrap are copied | open |
| B-9 | Owner idea (23 Dec 2026) | Open decision: containerisation in Docker (for learning) | open (decision) |
| B-10 | PR #30 review (was F25) | Plan B: unknown weather counts as "no rain" for parks (Tired) | open |
| B-11 | PR #30 review (was F26) | Plan B: duplicate activities both skipped in the deadline | open |
| B-12 | Task 11b grilling (was F29) | Rate limits loosened for the review/demo period | open |
| B-13 | Task 11b (was F30) | Countdown for the Plan B rate limit | open |
| B-14 | Error handling review (23 Dec 2026) (was F31) | One shared wrapper for route error handling | open |
| B-15 | Task 10b (was F20) | Daily view: "Today" uses the device's local date | open |
| B-16 | Task 10d (was F21) | Daily view: opening hours, "walk to next" and photos on activity cards | open |
| B-17 | PR #31 review (was F28) | Plan B: 60-second limit and end-to-end cancellation | open |
| B-18 | Task 9c1 (was F17) | Place search returns only the top match for a bare city name | open |
| B-19 | Task 10d review (was F24) | Daily view: "Free slot (moved to [day])" | open |
| B-20 | Review of task 11d | Plan B pop-up: the reducer does not guard against a request in flight | fixed in 11e |
| B-21 | Review of task 11d | Plan B pop-up: results and "Next up" go stale after the pop-up stays closed | open |
| B-22 | PR #35 review (task 11d) | Plan B pop-up: Escape in the place box closes the whole pop-up | fixed in 11e |
| B-23 | PR #35 review (task 11d) | Plan B pop-up: closing it does not return focus to "Change of plan?" | fixed in 11e |
| B-24 | PR #35 review (task 11d) | Browser test "Next up" depends on the clock (fails after 23:30) | fixed in 11e |
| B-25 | PR #35 review (task 11d) | Plan B pop-up: a late device-location answer can start a request after "Change location" | fixed in 11e |
| B-26 | PR #35 review (task 11d) | Plan B pop-up: "Next up" kept across midnight makes the first request fail | open |
| B-27 | PR #35 review (task 11d) | Plan B pop-up: three taps to start even when location is already allowed (REQ-2.1 says two) | fixed in 11e |
| B-28 | PR #35 review (task 11d) | Daily view: "Change of plan?" is not at the screen bottom on a short day | fixed in 11e |
| B-29 | Code review of task 11e | Plan B pop-up: where the location came from is kept outside the session state | open |
| B-30 | Code review of task 11e | Trips made in the form have no outdoor activities, so "Plan B for rain" never shows | open |
| B-31 | PR #36 review (task 11e) | Plan B: the affected activity is matched by day, time and name only | fixed (C4b) |
| B-32 | Hand check of task 11e | Plan B: late in the evening "No suitable places found nearby" does not say why | open |
| B-33 | Task 12a grilling | `npm run db:migrate` does not check that the database is local | open |
| B-34 | Task 12a checks | Supabase gives `anon` and `authenticated` full rights on our tables | open |
| B-35 | Task 12b grilling | Database connection pool on Vercel can exceed the Supabase Free session pooler | open |
| B-36 | Task 12b review | Preview deployments share the Google key with Production | open |
| B-37 | Task 12f review | Migration workflow trusts action tags and npm install scripts while it holds production credentials | open |
| B-38 | Task 12f review | Ledger check before migrating treats a missing ledger as an empty database, even when app tables exist | open |
| B-39 | Task 12f review | Ledger checks accept two migrations with the same timestamp | open |
| B-40 | Task 12c grilling | Vercel Authentication is switched off for previews during the mentor period | open |
| B-41 | F33 planning (25 Dec 2026, owner decision) | Health endpoint has no rate limit | open (accepted for now) |
| B-42 | F33 planning (25 Dec 2026) | Daily uptime check: Supabase activity unconfirmed, preview unchecked | open |
| B-43 | F33 PR review (25 Dec 2026) | Health check: a timed-out probe keeps waiting or running in the shared pool | open |
| B-44 | C4 slice 2 review (27 Dec 2026) | Plan B: tapping the same choice again doesn't re-apply it after an edit undid it | fixed (C4b) |
| B-45 | C4 slice 2 adversarial review (27 Dec 2026) | Edit trip: two refusal messages reach the form only as the general "couldn't save" message | fixed (C4 slice 3) |
| B-46 | C4 slice 2 adversarial review (27 Dec 2026) | Plan B: a choice refused after an edit moved the trip dates shows the old dates | fixed (C4b) |
| B-47 | C4b final review (27 Dec 2026) | Plan B: after a choice whose activity was deleted or moved on another device, the session can't recover through Plan B | open |
| B-48 | C4b final review (27 Dec 2026) | Plan B: an "Ideas for now" set confirmed after midnight is added on the new day | open |
| B-49 | C4b final review (27 Dec 2026) | Tests: the accept test helper sends what the server compares against | open |
| B-50 | C4b final review (27 Dec 2026) | Plan B: a rename during the search shows the old name; a refused card gives the same refusal again | open |
| B-51 | C4b review (27 Dec 2026) | Plan B: a provider place name with trailing spaces makes changing the choice refused | open |
| B-52 | C4 slice 3 review (1 Jan 2027) | Edit trip: a Plan B activity whose name has leading or trailing spaces can't be saved back once its day is past | open |
| B-53 | C4 slice 3 review (1 Jan 2027) | Edit trip: "Cancel" stays active while a save is running | open |
| B-54 | C4 slice 3 review (1 Jan 2027) | Edit trip: "today" is read once per visit, so a tab left open overnight still edits yesterday | open |
| B-55 | C4 slice 3 review (1 Jan 2027) | Edit trip: the server can't tell a save made from an old copy of the trip | open |
| B-56 | C4 slice 3 second review (1 Jan 2027) | Edit trip: a renamed activity keeps its old type and Plan B mark (decided: reset both) | open |
| B-57 | C4 slice 3 second review (1 Jan 2027) | Edit trip: the fresh load counts "a newer reload took over" as loaded | open |
| B-58 | C4 slice 3 second review (1 Jan 2027) | Edit trip: a trip deleted on another device gives "Please try again" instead of "doesn't exist" | open |
| B-59 | C4 slice 3 second review (1 Jan 2027) | Tests: three Edit trip cases have no Playwright spec | open |

## B-1: Overlapping Plan B refreshes and the rate limit

- **Problem:** two same-reason refreshes of the same options that arrive before either is saved both reach the limiter. With two slots left both use a slot although only one refresh is saved. With one slot left the second gets 429 instead of the saved answer (F27 says a same-reason double tap replays the saved answer).
- **Likelihood and impact:** rare. It needs a double tap while the limit (10 per trip per 10 minutes) is nearly used up. Nothing breaks: at worst one slot is wasted or a 429 shows once.
- **Proposed fix:** before answering 429 on a refresh, look for a saved refresh of the same parent request (`findRefreshChild`) and replay it. When the duplicate-refresh backstop in `requestPlanB` fires, give the loser's slot back (a small decrement query). Test with one slot left and two simultaneous same-reason refreshes: both get the same saved answer.
- **Where:** `src/server/planb/requestPlanB.ts`, `src/server/db/rateLimitQueries.ts`.
- **Status:** open. Target: a later release (not needed for the demo).

## B-2: Expired rate-limit rows can stay while the app is idle

- **Problem:** the cleanup in `checkRateLimit` runs on about 1 call in 20, so with no traffic old rows (hashed caller IP, one-minute windows) stay until later calls. The privacy page (task 15) therefore says only that a hashed IP is kept briefly, with no exact time. An exact promise (for example "deleted within an hour") is only possible once this item is fixed.
- **Likelihood and impact:** low. The rows hold no content and only a hash, but the stated retention is not enforced.
- **Proposed fix:** with task C3, an hourly Supabase Cron (pg_cron) job in a custom Drizzle migration deleting `rate_limits` rows whose `window_start` is older than 1 hour (pg_cron is available on local Supabase). Keep the cleanup in `checkRateLimit` as well. Test the job on the local database first.
- **Where:** new custom migration, `src/server/ratelimit/rateLimit.ts` stays.
- **Status:** open. Fix it before the privacy page promises an exact retention time.

## B-3: A repeated accept can return the wrong activity

- **Problem:** when the same option is accepted again (double tap, lost answer), `findPlanBActivityAt` (`src/server/db/acceptQueries.ts`) finds the activity by trip, place ID and the Plan B flag, with no ordering. If the trip has two Plan B activities at the same place (the same place accepted in two different Plan B sessions), the repeat can return the other one. If the activity was deleted since, the answer is made up from the repeat's `now` (`answerForAccepted` in `acceptPlanB.ts`). Nothing is changed in the database; only the answer of the repeat can be off.
- **Likelihood and impact:** very low. It needs the same place accepted in two sessions and then a repeat of the older accept. The screen only uses the answer to show the toast, and the daily view reloads the real plan.
- **Proposed fix:** a new column `plan_b_requests.accepted_activity_id` (migration, same pattern as `affected_activity_id`) set in the accept transaction to the row that was replaced or added; the repeat reads exactly that row. Test: accept place P in two sessions, repeat the first accept, expect the first activity. Cheaper alternative: order the lookup deterministically (not exact).
- **Where:** `src/server/db/acceptQueries.ts`, `src/server/planb/acceptPlanB.ts`, `src/server/db/schema.ts`.
- **Status:** fixed in task 11c (before the PR): when the choice-change rule (REQ-2.6, decision #39) was added, the session state got `accepted_activity_id`, and a repeat reads exactly that row. Tests in `acceptPlanB.db.test.ts`.

## B-4: `now.day` of an accept is not tied to the request's day

- **Problem:** accept only checks that `now.day` is some trip day. A request made on 14 June that affects "Castle" can be accepted with `now` = 15 June 00:10 (for example when the phone's clock passes midnight between the request and the tap): the Castle row is moved to the 15th and replaced by the option. Plan B is a same-day action.
- **Likelihood and impact:** low. It needs the traveller to accept around midnight (or a client with a wrong date), and it only changes the owner's own trip. No other trip is affected.
- **Proposed fix:** when the request had an affected activity, refuse (400 `invalid_request` on `now`) when `now.day` differs from that activity's day (`plan_b_requests.affected_activity.day`). For a request with no affected activity, store the request's day (new column) or accept the gap. Test both days.
- **Where:** `src/server/planb/acceptPlanB.ts` (and `plan_b_requests` for the no-activity case).
- **Status:** open. Target: a later release; decide before the Plan B screens go to real users (11d/11e may already send a fresh `now` per tap).

## B-5: The `Bearer` scheme name is case-sensitive

- **Problem:** the accept route reads the token with `/^Bearer (\S+)$/`, so `Authorization: bearer <token>` gets 404. HTTP (RFC 7235) says the scheme name is case-insensitive.
- **Likelihood and impact:** very low. The only caller, `apiClient.ts`, always sends `Bearer`. It would only matter for another client (a script, a test tool).
- **Proposed fix:** match case-insensitively (`/^bearer (\S+)$/i`) and add a route test for `bearer` and `BEARER`.
- **Where:** `src/app/api/v1/plan-b/[requestId]/accept/route.ts`.
- **Status:** fixed (PR #49, merged 25 Dec 2026): `bearerToken()` in `src/app/api/v1/_lib/` matches the scheme in any case, for both the accept and the admin route; unit test `bearerToken.test.ts`, admin route test now expects 200 for `bearer <key>`.

## B-6: The session-state queries are not scoped by trip ID

- **Problem:** in `commitAccept` the lock (`select ... for update`) and the final update of `accepted_option_id` / `accepted_activity_id` on the first request of the chain filter by request ID only, not by request ID and trip ID.
- **Likelihood and impact:** none today. The first request's ID comes from a chain walk where every step is already limited to the token's trip, so another trip cannot be reached. It is defence in depth against a future change to the chain walk.
- **Proposed fix:** add `eq(planBRequests.tripId, commit.tripId)` to both queries. No new test needed beyond the existing cross-trip tests.
- **Where:** `src/server/db/acceptQueries.ts`.
- **Status:** open. Target: a later release (optional).

## B-7: A missing request in the middle of a chain splits the session

- **Problem:** if a request in the middle of a refresh chain is missing, the chain walk stops and treats the last request it found as the first. One Plan B session would then have two state rows, so "the same option again" and "change the choice" could behave as for two sessions.
- **Likelihood and impact:** none today. A request is only deleted together with its whole trip (cascade), so a chain cannot lose a middle request. It would only appear if requests could be deleted on their own, for example by a cleanup job. Effect would be a wrong choice state within one trip, never across trips.
- **Proposed fix:** none needed now. If requests ever get their own cleanup, delete whole chains only, or store a session ID on every request of the chain instead of walking back.
- **Where:** `src/server/db/acceptQueries.ts` (chain walk).
- **Status:** open. Revisit with any cleanup of Plan B requests (task C3 and later).

## B-8: The refresh-chain walk and the Postgres error unwrap are copied

- **Problem:** `MAX_CHAIN`, the walk from a request back to the first request of its chain and the helper that unwraps a Postgres error (Drizzle puts the driver's error in `cause`) exist twice: in `src/server/db/planBQueries.ts` and in `src/server/db/acceptQueries.ts`.
- **Likelihood and impact:** none today, it only works. A later change to the chain rule (for example a longer chain) made in one place can be missed in the other.
- **Proposed fix:** move `MAX_CHAIN`, the error unwrap and the walk (taking a database or transaction handle) into one shared file in `src/server/db/` and use it from both. Existing tests cover the behaviour.
- **Where:** `src/server/db/planBQueries.ts`, `src/server/db/acceptQueries.ts`.
- **Status:** open. Target: a later release.

## B-9: Open decision: containerisation in Docker (for learning)

- **Question:** should the app (and possibly its CI and local setup) be containerised with Docker, mainly as a learning exercise?
- **Today:** Docker Desktop is only used for the local Supabase database (`supabase start`, CLAUDE.md §11). The app itself runs with `npm run dev` locally and is deployed to Vercel Hobby, which builds and runs it without a container of ours. CLAUDE.md §1 says to ask before adding a new service, provider or library.
- **What it could cover (to decide):** a `Dockerfile` for the Next.js app and a `docker compose` file that starts the app together with the local database; possibly running CI in the same image; no change to the Vercel deployment.
- **Trade-offs to weigh:** a learning gain and a reproducible local setup, against extra files to maintain, slower local development than plain `npm run dev`, and no benefit for the Vercel deployment.
- **Decision needed from:** the owner, after the MVP demo. No code until it is decided and, if yes, added to the stack in CLAUDE.md first.
- **Status:** open (decision). Not scheduled.

## B-10: Plan B: unknown weather counts as "no rain" for parks (Tired)

- **Moved from:** follow-up F25 in `docs/implementationplan.md` (found in: PR #30 review).
- **Description:** **Unknown weather is treated as "no rain" when ranking parks for Tired** (`src/server/planb/pickOptions.ts`): when an option has no weather, `?? 0` makes rain unlikely, so a park stays preferred. Missing data should not confirm that a park suits the rain. Fix: treat unknown weather as "unknown" and do not prefer a park; propose the REQ-2.3 wording first if the requirement is silent (§14.7)
- **Status:** open. Target: a later release.

## B-11: Plan B: duplicate activities both skipped in the deadline

- **Moved from:** follow-up F26 in `docs/implementationplan.md` (found in: PR #30 review).
- **Description:** **Duplicate activities are both skipped when the deadline is worked out** (`src/server/planb/getDeadline.ts`): the affected activity is matched by day, time and name, so two identical activities are both skipped and the deadline can fall back to 22:00 while one is still planned. Fix: skip only one match; cleaner: give activities an ID (touches `src/shared/`, with F14)
- **Status:** open. Target: a later release.

## B-12: Rate limits loosened for the review/demo period

- **Moved from:** follow-up F29 in `docs/implementationplan.md` (found in: Task 11b grilling).
- **Description:** **Rate limits for the review/demo period may be loosened with `RATE_LIMIT_PLAN_B_MAX` / `RATE_LIMIT_PLACES_MAX` in Vercel (11b).** In a later release go back to the recommended defaults (10 per trip per 10 min, 60 per caller per min), unset the variables and, if no longer needed, remove the override code
- **Now (task 12c, 24 Dec 2026):** `RATE_LIMIT_PLAN_B_MAX=50` (Plan B requests per trip per 10 minutes) and `RATE_LIMIT_PLACES_MAX=300` (places searches per caller per minute) in **both** Production and Preview, because mentors try the app on both and several of them may share one trip or one network (one IP). Cost guard: the Google key's restrictions, daily quotas and budget alert (set by the owner).
- **Status:** open. Target: after the mentor period (date picked by the owner; reminder in task 16). Undo steps: `docs/deploy.md` section 8.

## B-13: Countdown for the Plan B rate limit

- **Moved from:** follow-up F30 in `docs/implementationplan.md` (found in: Task 11b).
- **Description:** **Countdown for the Plan B rate limit (later release).** The server already sends `Retry-After` (seconds until the window ends) with the 429, but `ApiClientError` does not carry it. To show "try again in about N minutes" or disable "Try again" for that time: read the header in `apiClient.ts` (positive whole number only, else none), put it on `ApiClientError` as `retryAfterSeconds`, add tests, then use it in the Plan B sheet. The places search in the trip form could use it too. Until then the sheet shows the message only. Related: the place box only searches again when the typed text changes, so after a rate-limit message the user has to edit the text to search again (a retry button or automatic retry after the wait is part of this follow-up)
- **Status:** open. Target: a later release.

## B-14: One shared wrapper for route error handling

- **Moved from:** follow-up F31 in `docs/implementationplan.md` (found in: Error handling review (23 Dec 2026)).
- **Description:** **One shared wrapper for route error handling (later release, its own small task).** Today each of the 5 Route Handlers repeats `withRequestId(newRequestId(), …)`, a `try/catch` that calls `failedRouteResponse`, and a hand-typed file path string; nothing enforces it. A route that forgets it loses the `route_failed` log line and the request ID, and returns a framework error instead of the `apiErrorSchema` body. Plan: (1) add `handleRoute(file, handlerName, fn)` in `src/app/api/v1/_lib/` that sets the request ID, catches unexpected errors and returns `failedRouteResponse`; (2) move the 5 existing routes onto it, behaviour unchanged (existing route tests must pass untouched); (3) add a test in `src/architectureRules.test.ts` that scans `src/app/api/v1/**/route.ts` and fails when an exported handler (GET, POST, PATCH, DELETE) is not wrapped; (4) update `src/app/api/v1/README.md`. No requirement change and no new package. Do it as its own pull request, not inside a feature task; best before the routes for 11c `accept`, `extract`, `shared`, PATCH and DELETE multiply the copies
- **Status:** open. Target: a later release.

## B-15: Daily view: "Today" uses the device's local date

- **Moved from:** follow-up F20 in `docs/implementationplan.md` (found in: Task 10b).
- **Description:** "Today" uses the device's local date (REQ-1.7, 3.1). A traveller planning from another time zone, or crossing midnight at the destination, can see the wrong day as Today. Fix: derive today from the destination's time zone (needs the zone per destination from the places provider). The limitation is also written in the comment of `src/lib/tripTabs.ts`
- **Status:** open. Target: a future release.

## B-16: Daily view: opening hours, "walk to next" and photos on activity cards

- **Moved from:** follow-up F21 in `docs/implementationplan.md` (found in: Task 10d).
- **Description:** **Opening hours, "walk to next" and place photos on the daily view's activity cards.** The card keeps empty slots for them (task 10d). Each needs a Places or Routes call per activity, so it is a new outside data flow: requirement and disclosure (§5.9) first
- **Status:** open. Target: a future release.

## B-17: Plan B: 60-second limit and end-to-end cancellation

- **Moved from:** follow-up F28 in `docs/implementationplan.md` (found in: PR #31 review).
- **Description:** **60-second limit for a Plan B request (REQ-2.3: "Request exceeds 60 seconds → cancelled, with an error and Try again") and end-to-end cancellation.** Decided 23 Dec 2026: not for the MVP, a goal for a future release. Today only the per-provider timeouts apply; the route does not follow the client's disconnect, so work can still finish and be saved after the caller has gone. Later: an overall deadline in `requestPlanB`, the abort signal passed into `places.ts`, `routes.ts` and `weather.ts`, nothing saved after an abort, a `timeout` error code. **Requirement change approved and made 23 Dec 2026 (requirements v1.19, decision #38):** the edge case and the "90 % within 60 seconds" measure are marked later release in REQ-2.3
- **Status:** open. Target: a future release.

## B-18: Place search returns only the top match for a bare city name

- **Moved from:** follow-up F17 in `docs/implementationplan.md` (found in: Task 9c1).
- **Description:** Place search uses Google Text Search, which returns only the top match for a bare city name ("Frankfurt" gives only Frankfurt am Main). Google Autocomplete (New) would list several; it changes only `providers/places.ts` but adds a call for coordinates (cost) and needs a proposal first
- **Status:** open. Target: MVP 2 or earlier if testers complain.

## B-19: Daily view: "Free slot (moved to [day])"

- **Moved from:** follow-up F24 in `docs/implementationplan.md` (found in: Task 10d review).
- **Description:** **"Free slot (moved to [day])" on the daily view (REQ-3.1).** Not built in 10d: it needs activities moved to another day by Plan B (REQ-2.6, plan row C1). Requirement text stays in REQ-3.1, marked as a later release
- **Status:** open. Target: Task C1 / REQ-2.6.

## B-20: The Plan B reducer does not guard against a request in flight

- **Problem:** in `src/lib/planB/session.ts` the actions `reason_chosen`, `change_reason` and `change_location` start a new session and reset `busy` and `inFlight` even when a request is still on its way. The `busyRef` in `usePlanB.ts` holds the real guard, so the two could disagree.
- **Likelihood and impact:** none today. The buttons that dispatch these actions are hidden while the pop-up waits. It could appear in 11e, when the confirm and accept steps add more buttons.
- **Proposed fix:** ignore these actions in the reducer while `busy` is true (or abort the request on purpose), with a reducer test. Revisit in task 11e.
- **Where:** `src/lib/planB/session.ts`, `src/lib/planB/usePlanB.ts`.
- **Status:** fixed in 11e (branch `task-11e-plan-b-confirm`, waiting for merge): the reducer ignores these actions while `busy`; reducer test.

## B-21: Plan B results and "Next up" go stale after the pop-up stays closed

- **Problem:** the Plan B session is kept when the pop-up is closed with X (on purpose). If it is reopened hours later, the old cards ("open now", "Before [time]", "Already planned") and the "Next up" line are out of date; "Already planned" uses the page's `today` from load time.
- **Likelihood and impact:** low. Only a traveller who closes the pop-up and comes back much later without reloading sees it. Nothing breaks; the information is only old. Choosing is not possible before 11e, and the server checks again when an option is accepted.
- **Proposed fix:** remember when the session started and start a new one when the pop-up is reopened after a long gap (for example 30 minutes), or show "Results from [time]". Needs the owner's decision on the gap.
- **Where:** `src/components/plan-b/plan-b-provider.tsx` (was `plan-b-entry.tsx`), `src/lib/planB/session.ts`.
- **Status:** open. Target: a later release.

## B-22: Escape in the place box closes the whole Plan B pop-up

- **Problem:** the place box (`place-search-box.tsx`) closes its suggestion list on Escape, but the dialog library handles Escape first and closes the whole pop-up. The traveller loses the place they typed instead of only closing the list.
- **Likelihood and impact:** medium on a laptop (keyboard users), none on a phone. Nothing breaks; the typed text is lost and the location step has to be reopened.
- **Proposed fix:** in `plan-b-dialog.tsx` pass `onEscapeKeyDown` to the dialog content and call `preventDefault()` when the focused element is the combobox with `aria-expanded="true"`. Add a browser test: type in the place box, press Escape, the list closes and the pop-up stays.
- **Where:** `src/components/plan-b/plan-b-dialog.tsx`, `src/components/place-search-box.tsx`.
- **Status:** fixed in 11e: the place box marks an open list (`data-list-open`) and the pop-up ignores Escape then; browser test.

## B-23: Closing the pop-up does not return focus to "Change of plan?"

- **Problem:** the button that opens the pop-up is outside the dialog and is not registered as its trigger, so after closing, keyboard focus is lost (it goes to the page body). The close test only checks that the pop-up is hidden.
- **Likelihood and impact:** every keyboard or screen-reader user who opens and closes the pop-up. Nothing breaks, but it is an accessibility gap.
- **Proposed fix:** export `DialogTrigger` from `src/components/ui/dialog.tsx` and wrap the button in `plan-b-entry.tsx` with it (`asChild`), or restore focus in `onCloseAutoFocus` with a ref. Extend the browser test: after Escape or X, the button has focus.
- **Where:** `src/components/plan-b/plan-b-entry.tsx`, `src/components/ui/dialog.tsx`.
- **Status:** fixed in 11e: the opener is remembered and gets the focus back in `onCloseAutoFocus` (`plan-b-provider.tsx`); browser tests after X, Escape and Confirm; after a choice from "Plan B for rain" (its activity is replaced) the focus goes to "Change of plan?".

## B-24: The "Next up" browser test depends on the clock

- **Problem:** the test "the request names the activity shown as Next up" creates an activity at 23:30 and expects it to be upcoming, without freezing the browser clock. After 23:30 it fails with no code change. Other new tests also use fixed times (for example "00:00" and "23:59" for the already-planned wording).
- **Likelihood and impact:** certain if the tests are run late in the evening. It is a test problem only; the browser tests are not part of CI yet.
- **Proposed fix:** freeze the browser clock with Playwright's `page.clock.setFixedTime` (for example 10:00 on the trip day) in the tests that depend on the time, and keep the activity times fixed relative to it.
- **Where:** `e2e/plan-b-sheet.spec.ts`.
- **Status:** fixed in 11e: `freezeClock` in `e2e/support/trips.ts` (`page.clock.setFixedTime`), used by every time-dependent browser test.

## B-25: A late device-location answer can start a request after "Change location"

- **Problem:** tap "Use my location", then "Skip"; once cards appear, tap "Change location" before the device answers. The late answer only checks that the location step is open, so it can submit the old coordinates without a new choice, instead of leaving the choice to the traveller (REQ-2.1 fallback is the destination).
- **Likelihood and impact:** low. It needs a slow device answer (up to 10 s) and quick taps. The result is a Plan B for a position the traveller did not choose at that moment.
- **Proposed fix:** give each device-location request a number in `usePlanB.ts` and accept an answer only if it is the latest one and the state is still "locating" (`change_location` clears it). Add a hook-level or browser test for the sequence.
- **Where:** `src/lib/planB/usePlanB.ts` (`requestDeviceLocation`).
- **Status:** fixed in 11e: `createLatestOnly` numbers the device-location requests; Skip, a chosen place, Change location and Change reason make a running one stale; unit test.

## B-26: "Next up" kept across midnight makes the first request fail

- **Problem:** on a multi-day trip, the traveller picks a reason before midnight and finishes the location step after midnight. The pop-up keeps yesterday's "Next up" activity but sends today's date; the server rejects the mismatch and "Try again" repeats the same request. REQ-2.1 says the next upcoming activity today.
- **Likelihood and impact:** very low (a few minutes around midnight on a trip day). The traveller can recover by tapping "Change reason".
- **Proposed fix:** when the first request is built, send `affectedActivity` only if its day equals the device date at that moment, otherwise send none and let the server pick. Add a test with a fake clock.
- **Where:** `src/lib/planB/usePlanB.ts`, `src/lib/planB/requestBody.ts`.
- **Status:** open. Target: a later release.

## B-27: Three taps to start even when location is already allowed

- **Problem:** REQ-2.1 says a Plan B takes two taps from the daily view (open the pop-up, tap a reason). With the location step decided in task 11d (the device is asked only when "Use my location" is tapped), it takes three: open, reason, then "Use my location" or "Skip".
- **Likelihood and impact:** every use. Nothing breaks; it is slower than the requirement says. It conflicts with the owner's 11d decision, so it is a requirement question more than a bug.
- **Proposed fix:** decide with the owner. Option: when the browser already allows location (Permissions API says "granted"), use the device position straight after the reason tap and show the disclosure sentence while waiting; keep the location step otherwise. Update REQ-2.1 and decision #24 wording first (CLAUDE.md 14.7). Belongs with the "Plan B for rain" location work in 11e.
- **Where:** `src/lib/planB/usePlanB.ts`, `src/components/plan-b/location-step.tsx`, `docs/requirements.md` REQ-2.1.
- **Status:** decided and fixed in 11e: when the browser already allows location, a reason tap starts at once with the device position and the waiting state shows the disclosure sentence; otherwise the location step stays (requirements v1.24, REQ-2.1, decision 24); browser tests.

## B-28: "Change of plan?" is not at the screen bottom on a short day

- **Problem:** the button sits in a sticky wrapper, so on a day with few activities (page shorter than the screen) it appears right under the content instead of at the bottom of the screen. Decision 41 says centred at the bottom of the screen.
- **Likelihood and impact:** every short or empty day. Cosmetic; the button works.
- **Proposed fix:** make the daily view page at least as tall as the screen and push the button to the bottom (flex column with `mt-auto`), or fix the button above the tab bar and add bottom padding to the page. Do it together with the daily-view restyle in 11e.
- **Where:** `src/components/day-actions.tsx`, `src/components/day-page.tsx`.
- **Status:** fixed in 11e: the button is fixed above the phone tab bar (bottom of the screen on a laptop) and the page has bottom padding; unit and browser test.

## B-29: Where the location came from is kept outside the session state

- **Problem:** in `src/lib/planB/usePlanB.ts` a separate flag (`fromFallbackRef`) remembers that the stored location is the trip-destination fallback of "Plan B for rain", next to `state.location` in the reducer. It is reset in four places (choosing a place, Change location, a reason tap, a direct start), so the two can drift apart in a later change, and the rule cannot be tested without a browser.
- **Likelihood and impact:** none today (the behaviour is covered by a browser test and a reducer test). A maintenance risk only.
- **Proposed fix:** store the location's source in `PlanBState` (for example `location: { point, source: "chosen" | "device" | "fallback" }`) and let the reducer decide whether a reason tap may reuse it; drop the `forgetLocation` action flag and the ref; reducer tests for each source.
- **Where:** `src/lib/planB/usePlanB.ts`, `src/lib/planB/session.ts`.
- **Status:** open. Target: a later Plan B task (owner agreed not to fix it in 11e).

## B-30: Trips made in the form have no outdoor activities, so "Plan B for rain" never shows

- **Problem:** the Create trip form sends activities without a type, so they are saved as `unknown`. "Rain likely" and the "Plan B for rain" button (REQ-3.2, REQ-2.1, F23) only appear for `outdoor` activities, so they never show on a trip made in the app. REQ-1.3 says the type is set automatically from the name and place category, but that comes with the AI reading of the pasted plan (moved to week 4+, decision 22). The browser tests create outdoor activities through the API, so they pass.
- **Likelihood and impact:** every real trip until the type is set. Nothing breaks; "Plan B for rain" and "Rain likely" are invisible in a real demo. "Change of plan?" → Rain still works.
- **Proposed fix:** decide with the owner (CLAUDE.md 14.7): either set the type from the matched place's category when the trip is saved (a rule-based mapping like `activityTypeForCategory`, needs the place category from the places search), or add an Indoor/Outdoor choice to each activity in the form, or wait for the AI reading. Update REQ-1.3/1.4 first.
- **Where:** `src/lib/tripForm/toTripCandidate.ts`, `src/server/trips/`, `docs/requirements.md` REQ-1.3, REQ-1.4.
- **Status:** open (decision). Target: before the 2 Jan demo if "Plan B for rain" should be shown.

## B-31: The affected activity is matched by day, time and name only

- **Problem:** the server finds the activity a Plan B replaces by day, time and name (`src/server/planb/resolveAffectedActivity.ts`, first match). If an indoor and an outdoor activity share the same name and time on the same day, "Plan B for rain" on the outdoor card can make Confirm replace the indoor one. REQ-2.6 says "All other activities stay unchanged."
- **Likelihood and impact:** very low (two activities with the same name at the same time). The wrong activity is replaced; the traveller sees it on the daily view.
- **Proposed fix:** send the activity's type (or its row ID) with `affectedActivity` and match on it on the server. That changes the shared schema `planBRequestSchema` in `src/shared/` (CLAUDE.md 2.12: propose first, owner approval), plus a server test with two same-named activities.
- **Where:** `src/shared/planBApi.ts`, `src/server/planb/resolveAffectedActivity.ts`, `src/lib/planB/requestBody.ts`.
- **Status:** fixed in task C4b (27 Dec 2026): the Plan B request sends the activity's id and the server finds it by id among today's activities (day, time and name only as the fallback without an id); the confirmation names time and place. Tests: `acceptAfterEdit.db.test.ts` "B-31", `resolveAffectedActivity.test.ts`, `requestBody.test.ts`.

## B-32: Late in the evening "No suitable places found nearby" does not say why

- **Problem:** after about 21:00 (device time), when no planned activity follows, the time-window check (arrive before 22:00, REQ-2.4 check 4) and the opening check (open for at least 60 more minutes, decision #5) rule out every place. The pop-up then shows "No suitable places found nearby" for every reason. That is true but unhelpful: the traveller does not learn that the hour is the cause, and tries every reason in vain. Found in the hand check of 11e at 21:57 (Google answered with 8 to 26 candidates per reason; all failed the two checks).
- **Likelihood and impact:** every Plan B in the late evening without a later activity. Nothing breaks; the message is misleading.
- **Proposed fix:** when the engine finds candidates but every one fails the time window or the opening check (or the deadline is less than about 30 minutes away), answer with a reason (for example `too_late`) and show "It's late: most places close soon. Try again tomorrow." instead. Needs a requirement change first (REQ-2.3 empty-state wording, CLAUDE.md 14.7), a field in the shared response schema (CLAUDE.md 2.12, owner approval) and tests at 21:30 and 21:59.
- **Where:** `src/server/planb/` (engine, `getDeadline.ts`), `src/shared/planBApi.ts`, `src/components/plan-b/options-step.tsx`, `docs/requirements.md` REQ-2.3.
- **Status:** open. Target: a later Plan B task.

## B-33: `npm run db:migrate` does not check that the database is local

- **Problem:** the script loads `.env.local` and migrates whatever `DATABASE_URL` it finds. If `DATABASE_URL` is already set in the shell (Node gives the shell value priority over the file), or `.env.local` points somewhere else, it migrates that database instead, possibly the cloud one, without any warning. Cloud migrations are meant to run only through the separate command in the deploy runbook (task 12a/12c) and later the migration job (12f).
- **Likelihood and impact:** low; needs a cloud string in the shell or in `.env.local`. Migrations are add-only, so the damage is an unplanned migration of the cloud database, not data loss.
- **Proposed fix:** a small guard before `drizzle-kit migrate` in the npm script that refuses any URL that is not local, reusing the rule in `src/server/db/localDatabase.ts`.
- **Where:** `package.json` (`db:migrate`), `src/server/db/localDatabase.ts`.
- **Status:** open. Recorded only (owner's decision in the task 12a grilling, 24 Dec 2026).

## B-34: Supabase gives `anon` and `authenticated` full rights on our tables

- **Problem:** in the cloud project (and the local Supabase database), the Supabase API roles `anon` and `authenticated` have every privilege (select, insert, update, delete, truncate, references, trigger) on all six app tables. None of our migrations grants or revokes them; the project was created with "Grant API access to new tables automatically" unticked, and the grants still appeared. Found in the 12a access check (24 Dec 2026).
- **Likelihood and impact:** low today. For reading and writing rows two locks block these roles: row-level security with no policies on every table (checked in 12a: as `anon` a select returns no rows and an insert is refused), and the Data API switched off. Row-level security does **not** cover `TRUNCATE`, `REFERENCES` and `TRIGGER`; for those only the Data API being off protects, and the Data API offers no way to send them anyway. A leak of rows would need both locks to fail (a new table without RLS **and** the Data API switched back on).
- **Proposed fix:** a custom Drizzle migration that revokes all privileges on the app tables (and the default privileges in `public`) from `anon` and `authenticated`, guarded so it does nothing where those roles do not exist (CI's plain Postgres). The app connects as `postgres` and is not affected.
- **Where:** `drizzle/` (new custom migration), the 12a access check.
- **Status:** open. Owner's decision (24 Dec 2026): keep it simple now, document it.

## B-35: Database connection pool on Vercel can exceed the Supabase Free session pooler

- **Problem:** the app's database driver (postgres.js) keeps up to 10 connections per server instance and never closes idle ones (`src/server/db/client.ts`, driver defaults). The Supabase Free session pooler gives about 15 database connections in total, and in session mode every open client connection holds one. Two busy Vercel instances (10 + 10), or idle connections kept by sleeping instances, can use them up; further requests then fail with "max clients reached".
- **Likelihood and impact:** low for the demo (little traffic, usually one instance); higher with real users. Impact: database requests fail (saving or opening trips) until connections are released.
- **Proposed fix:** pass `max: 3` and `idle_timeout: 20` (seconds) in `src/server/db/connectionOptions.ts`, with a unit test; or switch to the transaction pooler (port 6543) with `prepare: false`. Check the pooler limit in the Supabase dashboard first.
- **Where:** `src/server/db/connectionOptions.ts`, `src/server/db/client.ts`.
- **Status:** open. Owner's decision in the task 12b grilling (24 Dec 2026): keep the default for now.

## B-36: Preview deployments share the Google key with Production

- **Problem:** Preview deployments use the same `GOOGLE_MAPS_API_KEY` as Production. Every branch pushed to the repo (also Dependabot's) is built and run with the Preview variables before review, so unreviewed code can use the production key. (The database and the other secrets are already separate: `lets-go-preview` with its own `DATABASE_URL`, `SHARE_TOKEN_SECRET` and `RATE_LIMIT_SECRET`, decided after the PR #40 review.)
- **Likelihood and impact:** low. The key gives no access to trip data; a misuse costs money (no daily quota cap) and counts against the production budget. Vercel Authentication and Git Fork Protection do not stop code on a pushed branch from reading it.
- **Proposed fix:** a Preview-only Google key, restricted to Places API (New) + Routes API, with a low daily quota cap; revoke it on its own if it leaks.
- **Where:** Google Cloud console, Vercel Preview variables.
- **Status:** open. Recorded in task 12b (24 Dec 2026); target before real users.

## B-37: Migration workflow trusts action tags and npm install scripts while it holds production credentials

- **Problem:** `.github/workflows/migrate.yml` uses `actions/checkout@v7` and `actions/setup-node@v7` pinned by tag, not by commit SHA, and `npm ci` runs the dependencies' install scripts in the same job that later receives the production `DATABASE_URL`. A hijacked action tag or a compromised package could read the secret in a later step of that job. `ci.yml` does the same, but it holds no real secret.
- **Likelihood and impact:** low (needs a supply-chain compromise of a GitHub action or an npm package); impact high (production database credentials).
- **Proposed fix:** pin both actions by commit SHA in `migrate.yml` (Dependabot keeps SHA pins updated), and try `npm ci --ignore-scripts` there; first check that drizzle-kit and its esbuild still work without their install scripts, and that the ledger check still runs.
- **Where:** `.github/workflows/migrate.yml`.
- **Status:** open. Found in the task 12f review (24 Dec 2026); owner's decision: backlog, not fixed in 12f.

## B-38: Ledger check before migrating treats a missing ledger as an empty database, even when app tables exist

- **Problem:** before migrating, `npm run db:check-ledger` (with `LEDGER_CHECK=before`) counts a missing ledger (`42P01` / `3F000`) as a brand-new database: "0 rows, 11 pending". If the ledger was deleted or hidden on a database that still has the app tables, the workflow then runs Drizzle anyway. Drizzle first creates a new, empty ledger (outside its transaction), then tries migration 0000, which fails because the tables already exist, and the transaction rolls back. Reproduced by the reviewer on a disposable Postgres.
- **Likelihood and impact:** very low: someone would have to delete `drizzle.__drizzle_migrations` on a cloud database by hand. No data is changed (the failed migration is rolled back), but an empty ledger table is left behind and every later run fails the same way until someone repairs the ledger by hand.
- **Proposed fix:** allow the "empty database" case only when no app-owned objects exist (for example, none of the tables in `src/server/db/schema.ts` in `public`); if the ledger is missing or empty on a database that has them, stop before running Drizzle with a clear message. Unit test for the decision plus a local throwaway-database test.
- **Where:** `src/server/db/checkMigrationLedger.try.ts`, `src/server/db/migrationLedger.ts`.
- **Status:** open. Found in the task 12f review (24 Dec 2026); owner's decision: backlog, nothing breaks today (both cloud ledgers exist and match).

## B-39: Ledger checks accept two migrations with the same timestamp

- **Problem:** Drizzle applies a pending migration only when its journal time (`when`) is newer than the last applied one. If two migrations had the same time, the second would be skipped without an error while later ones still run (verified by the reviewer). The test of the committed journal only checks sorted order, which allows ties, and the ledger check before migrating does not look for them; the exact check after migrating would catch it, but only after other migrations were applied.
- **Likelihood and impact:** very low: `drizzle-kit generate` takes the time in milliseconds when the file is made, so a tie needs a hand-edited journal. Today all 11 times are strictly increasing (checked 24 Dec 2026). Impact: one migration silently missing on the cloud databases until the exact check turns the run red.
- **Proposed fix:** require strictly increasing journal times, in the unit test of the committed `drizzle/` folder (so CI fails on the PR) and in the ledger check before migrating (so the workflow stops before anything is applied).
- **Where:** `src/server/db/migrationLedger.ts`, `src/server/db/migrationLedger.test.ts`.
- **Status:** open. Found in the task 12f review (24 Dec 2026); owner's decision: backlog, nothing breaks today.

## B-40: Vercel Authentication is switched off for previews during the mentor period

- **Problem:** so that mentors can try previews without a Vercel login, Vercel Authentication is off for preview deployments (owner's decision in the task 12c grilling, 24 Dec 2026). Anyone with a preview URL can open it. Previews run the code of every pushed branch before review, with the Preview variables: the `lets-go-preview` database (test data only), its own share-token and rate-limit secrets, Plan B switched on, and the Google key shared with Production (B-36).
- **Likelihood and impact:** low. Treat previews as public: the URL pattern is in `docs/deploy.md` and Vercel posts preview links on public pull requests. A stranger gets the same surface as production (create trips, open trips whose links they have, places search, Plan B), but against the preview database with test data only; trips cannot be listed without their links. Git Fork Protection stays on, so code from someone else's fork is not built without approval. Google costs are capped by the key's quotas, the budget alert and the rate limits. Worst case: a stranger spends some of the Google quota through a preview.
- **Proposed fix:** switch Vercel Authentication back on for previews after the mentor period (Vercel → Settings → Deployment Protection), then check that a preview asks for a login. Steps: `docs/deploy.md` section 8.
- **Where:** Vercel project settings.
- **Status:** open. Target: after the mentor period (date picked by the owner; reminder in task 16).

## B-41: The health endpoint has no rate limit

- **Problem:** `GET /api/v1/health` (REQ-5.1) is public, needs no token and runs `select 1` on the database on every call, without a rate limit (owner's decision in the F33 planning, 25 Dec 2026). A rate-limit check would itself write to the database on every call, so it would cost more than the health check.
- **Likelihood and impact:** low. `select 1` is about the cheapest query there is and calls no outside service (no Google or AI cost). Someone calling it very often uses Vercel function time and database connections (pool of 10, B-35), and could slow other requests a little.
- **Proposed fix:** if the Vercel logs show many health calls that are not the daily check, add the places-style limit (hashed IP, for example 60 per minute) or answer from a short in-memory cache (for example 10 seconds).
- **Where:** `src/app/api/v1/health/route.ts`, `src/server/health/checkHealth.ts`.
- **Status:** open (accepted for now).

## B-42: Daily uptime check: Supabase activity unconfirmed, preview database unchecked

- **Problem:** the daily `uptime.yml` run (F33) calls the production health endpoint, which runs `select 1` through the session pooler. It is not confirmed that this counts as activity that stops Supabase from pausing the Free project after about 7 idle days. The preview project `lets-go-preview` is not checked at all (preview URLs change with every deploy), so it can pause unnoticed.
- **Likelihood and impact:** medium for preview (it is used only when a PR is open), unknown for production. A paused project makes the app fail to load trips until it is restored (`docs/deploy.md` section 4); production failures are at least reported by the daily check.
- **Proposed fix:** watch whether production stays active over a week with only the daily check (Supabase dashboard → project → usage). If it pauses anyway, or for preview, add a second scheduled step that runs `select 1` directly on each database with the existing `db-preview` / `db-production` secrets, or find the activity rule in Supabase's documentation.
- **Where:** `.github/workflows/uptime.yml`, Supabase projects.
- **Status:** open.

## B-43: Health check: a timed-out probe keeps waiting or running in the shared pool

- **Problem:** `checkHealth` (`src/server/health/checkHealth.ts`) stops waiting after 5 seconds with `Promise.race` and answers 503, but the `select 1` itself is not cancelled. It stays queued for a connection, or keeps running, in the same pool of 10 connections that trip requests use (B-35). During a database slowdown, every further health call adds one more waiting query while the app is already struggling.
- **Likelihood and impact:** low. Production gets one scheduled call a day; it only matters when someone calls `/health` often during a slowdown (no rate limit, B-41). Then trip requests wait longer for a connection.
- **Proposed fix:** cancel the probe at the driver level, for this query only: run it on the shared pool's postgres.js client (`getDb().$client`) with `.signal(AbortSignal.timeout(5000))`. A queued probe is then removed from the queue, a running one gets a Postgres cancel request (log code `57014`, update `docs/deploy.md` section 9). Trip query timeouts stay unchanged. Let concurrent health calls share one probe (at most one per server instance). Tests: the signal is passed and fires at 5 s; against the local database, a `pg_sleep(30)` through the same cancellable helper is gone from `pg_stat_activity` after the limit; concurrent calls run one query.
- **Where:** `src/server/health/checkHealth.ts`, `src/server/db/healthQueries.ts`.
- **Status:** open (owner decision 25 Dec 2026: fix later).

## B-44: Plan B: tapping the same choice again doesn't re-apply it after an edit undid it

- **Problem:** `commitAccept` (`src/server/db/acceptQueries.ts`, the "unchanged" path) treats a repeated accept of the same option as already done whenever the session's accepted row still exists. Since C4 (Edit trip), a save from an outdated copy can change that row back ("the last save wins", today is editable). Example, trip 13–17 June, on 15 June: phone A accepts "Science museum" for today's 12:00 "Zoo"; phone B, opened before that, saves an edit with its old copy, so the row is "Zoo" again; Julia taps "Science museum" again in the same Plan B: the server answers "unchanged" with "Zoo" and doesn't apply the choice.
- **Likelihood and impact:** low. It needs two devices editing the same day, one of them with a copy from before the Plan B. Julia can start a new Plan B, which works normally.
- **Proposed fix:** reuse the "unchanged" answer only when the row still holds the chosen option (`isPlanB` and the option's `placeId`); otherwise apply the choice again to that same row by ID (no new row, no second "accepted" event, or a decision on counting it). Tests: accept, edit the row back by ID, accept the same option again → the row holds the option, still one row for today.
- **Where:** `src/server/db/acceptQueries.ts`, `src/server/planb/acceptAfterEdit.db.test.ts`.
- **Status:** fixed in task C4b (branch `task-c4b-plan-b-safety`, 27 Dec 2026): "already done" only while the row still holds the choice (Plan B, same place, today). Otherwise the confirmation (which named the choice) no longer matches the row, so the save is refused with "Your plan changed while you were choosing. Please look for Plan B again." instead of a silent "already done" (owner decision with D1, decision #46). Test: `acceptAfterEdit.db.test.ts` "B-44".

## B-45: Edit trip: two refusal messages reach the form only as the general "couldn't save" message

- **Problem:** `checkEditLimits` (`src/server/trips/checkEditLimits.ts`) sends "This trip has ended and can't be edited" with path `""` and "Activities on past days can't be deleted" with path `"activities"`. `describeSaveError` (`src/lib/tripForm/saveError.ts`) shows no server text that belongs to no field, so both become "We couldn't save your trip. Please try again.", and trying again can never work.
- **Likelihood and impact:** low now (the edit screen doesn't exist yet; it locks past days and hides "Edit trip" on an ended trip), but a stale screen or a second device can still get these refusals.
- **Proposed fix:** in slice 3, the edit screen shows these two known messages as the general message (an allow-list of the server's own refusal texts, or a code per refusal), with a test per message.
- **Where:** `src/lib/tripForm/saveError.ts`, the edit screen (slice 3).
- **Status:** fixed (C4 slice 3, branch `task-c4-edit-screen`, 1 Jan 2027): `describeSaveError` shows these two exact texts as themselves (allow-list from `src/shared/editLimits.ts`), any other server text without a field still gives the general message; unit tests per message and a Playwright spec.

## B-46: Plan B: a choice refused after an edit moved the trip dates shows the old dates

- **Problem:** when an edit moves the trip dates while a Plan B choice waits, the accept is refused as outside the trip dates (correct), but the message is built from the dates the page loaded (`src/lib/planB/useAccept.ts`), e.g. "Plan B works on your trip days (14–16 June)" on 14 June, and the cards stay on screen.
- **Likelihood and impact:** low (two devices, an edit of the dates at the moment of a choice); confusing, nothing is saved wrongly.
- **Proposed fix:** after an `outside_trip_dates` refusal of a choice, reload the trip (refreshTrip) and show the message with the new dates; test in Playwright.
- **Where:** `src/lib/planB/useAccept.ts`, `src/components/plan-b/plan-b-provider.tsx`.
- **Status:** fixed in task C4b (branch `task-c4b-plan-b-safety`, 27 Dec 2026): after an `outside_trip_dates` refusal the trip is reloaded and handed to the day view (which then shows the new start), and the message uses the new dates. Test: Playwright "B-46".

## B-47: Plan B: after a choice whose activity was deleted or moved on another device, the session can't recover through Plan B

- **Problem:** after a choice, `replacementFor` (`src/lib/planB/session.ts`) always returns the session's chosen activity. If another device deletes it or moves it to another day, every Confirm in that session sends the chosen activity and is refused ("Your plan changed while you were choosing…"), and "Show other options" returns a set naming no activity while the header still shows the deleted choice. Only "Change reason", "Change location" or a page reload start over.
- **Likelihood and impact:** low (two devices, an edit of the chosen Plan B activity during the session). Nothing is saved wrongly; the traveller is stuck until a new session.
- **Proposed fix:** when an accept is refused with "plan changed" (or a reload shows the chosen activity is gone or not today's), clear `chosen` in the session and start the next search as a new session; the header then follows the server's answer again. Playwright: accept, delete the chosen row via PATCH, Confirm another card → refused → "Show other options" → header and Confirm match the new answer.
- **Where:** `src/lib/planB/session.ts`, `src/lib/planB/usePlanB.ts`, `src/lib/planB/useAccept.ts`.
- **Status:** open (C4b final review, stop rule: not data-damaging).

## B-48: Plan B: an "Ideas for now" set confirmed after midnight is added on the new day

- **Problem:** a set without a target (`affectedActivity: null`) confirmed after midnight is added on the new day at 00:05 (`commitAccept` has no day check when both targets are null). The options were checked against the previous day's opening hours and the 22:00 limit. REQ-2.6 says "or the day changed" saves nothing.
- **Likelihood and impact:** low (pop-up left open over midnight). The traveller did confirm "added to today's plan", so no data is damaged, but the place may be closed.
- **Proposed fix:** keep the search's day on the Plan B request (it is `now.day` at request time) and refuse an accept whose `now.day` differs, also for a null target; db test.
- **Where:** `src/server/db/acceptQueries.ts`, `src/server/db/planBQueries.ts`.
- **Status:** open (C4b final review, stop rule).

## B-49: Tests: the accept test helper sends what the server compares against

- **Problem:** `shownTarget()` in `src/server/planb/acceptPlanB.db.test.ts` reads the session's current target from the database at confirm time, i.e. exactly what `commitAccept` compares. Tests using it can't catch a client that sends an outdated activity. (`acceptAfterEdit.db.test.ts` now sends what the screen really showed for the edit cases.)
- **Likelihood and impact:** test gap only.
- **Proposed fix:** make the helper send what the Plan B answer (or the accept answer after a choice) contained, like the client; keep a separate assertion helper for the database state.
- **Where:** `src/server/planb/acceptPlanB.db.test.ts`.
- **Status:** open (C4b final review, stop rule).

## B-50: Plan B: a rename during the search shows the old name; a refused card gives the same refusal again

- **Problem:** `requestPlanB` returns the target as read before the providers search, so an edit that renames it during the search (same id, same day) is shown with the old name (the save is then refused by the content check, decision #46). After a refused Confirm the cards stay with the same header, and tapping them again gives the same refusal until a new search. Also: a retried "Show other options" (the same request sent again, `replaySavedRefresh` in `src/server/planb/requestPlanB.ts`) names its activity without a today filter, so after an edit moved it to tomorrow the header says "This replaces Zoo (15:00)"; Confirm is then refused (C4b independent review).
- **Likelihood and impact:** low; display only, nothing is saved wrongly.
- **Proposed fix:** read the target back inside `insertPlanBRequest` (already held with "key share") and answer with that copy; after a "plan changed" refusal, mark the shown set as outdated (hide "Choose this" and offer "Look again").
- **Where:** `src/server/planb/requestPlanB.ts`, `src/server/db/planBQueries.ts`, `src/components/plan-b/options-step.tsx`.
- **Status:** open (C4b final review, stop rule).

## B-51: Plan B: a provider place name with trailing spaces makes changing the choice refused

- **Problem:** the accepted activity's name comes from the provider's place name and is stored trimmed (`activitySchema` trims names), but the accept answer and the session's `chosen` keep the untrimmed name. Changing the choice then sends the untrimmed name, which no longer matches the row, and the server refuses ("Your plan changed while you were choosing…") although nothing was edited.
- **Likelihood and impact:** low (a provider name with leading or trailing spaces). Nothing is saved wrongly; the traveller has to look for Plan B again.
- **Proposed fix:** trim provider names where options are built (or answer the accept with the row as stored, `rowToActivity`), so `chosen` equals the row; db test with a name "Museum ".
- **Where:** `src/server/planb/acceptPlanB.ts` (`activityFor`), `src/server/db/acceptQueries.ts`, the places provider.
- **Status:** open (C4b review, stop rule: nothing is written wrongly).

## B-52: Edit trip: a Plan B activity whose name has leading or trailing spaces can't be saved back once its day is past

- **Problem:** a confirmed Plan B stores the provider's place name as it came (`activityFor` in `src/server/planb/acceptPlanB.ts` uses `option.name` untrimmed; so B-51's "is stored trimmed" is not right). The edit form sends the locked past-day card back, `activitySchema` trims the name, and `checkEditLimits.sameContent` compares it with the untrimmed stored name: the save is refused with "Activities on past days can't be changed" at a locked card that has no boxes, and the card stays locked, so the trip can't be saved at all. On today or later days the same trim quietly changes the stored name on the next save.
- **Likelihood and impact:** low (a provider name with leading or trailing spaces, on a day that has passed). Nothing is lost; the traveller can't save other edits (Cancel works).
- **Proposed fix:** trim provider names where options are built (fixes B-51 too), plus a data fix for rows already stored; or compare trimmed names in `sameContent`. Test: a stored past Plan B "Café Extrablatt " round-trips through the edit form and the server.
- **Where:** `src/server/planb/acceptPlanB.ts`, the places provider, `src/server/trips/checkEditLimits.ts`.
- **Status:** open (C4 slice 3 review, stop rule: nothing is lost or damaged; owner decision 1 Jan 2027).

## B-53: Edit trip: "Cancel" stays active while a save is running

- **Problem:** the "Cancel" link on the edit screen isn't disabled while saving. Tapping Save (or Continue) and then Cancel still saves the trip; "Trip saved" appears and the overview opens.
- **Likelihood and impact:** low; what the traveller chose to save is saved, only Cancel doesn't stop it.
- **Proposed fix:** show Cancel as disabled (not a link) while `saving` or `saved`; Playwright check.
- **Where:** `src/components/trip-form/edit-trip-screen.tsx`.
- **Status:** open (C4 slice 3 review, owner decision 1 Jan 2027).

## B-54: Edit trip: "today" is read once per visit, so a tab left open overnight still edits yesterday

- **Problem:** `TripArea` reads the device date once per visit. A tab opened on the trip's last evening still offers "Edit trip" the next morning, and the save sends the old date as `today`, which the server trusts, so what is really yesterday can still be changed. A tab that crosses midnight while editing can also lock a row that was already changed, and the save is then refused with no way to undo it in the form.
- **Likelihood and impact:** low; part of the known device-date limit (F20), made a little worse by the frozen date.
- **Proposed fix:** read the date again when the edit screen opens and on Save (and in the overview's "Edit trip" check); decide together with F20.
- **Where:** `src/components/trip-area.tsx`, `src/components/trip-form/edit-trip-screen.tsx`.
- **Status:** open (C4 slice 3 review, owner decision 1 Jan 2027).

## B-55: Edit trip: the server can't tell a save made from an old copy of the trip

- **Problem:** the edit screen now loads the trip fresh when it opens (review D1, fixed in C4 slice 3), but a change made elsewhere while the form is open (a partner's Plan B, a second edit) is still deleted or undone by the save, because the save sends every activity and missing ids count as removed. REQ-1.6 accepts "the last save wins" for two edits; a Plan B confirmed meanwhile is the case that hurts.
- **Likelihood and impact:** low (two devices active within the minutes the form is open); the other change is lost without a message.
- **Proposed fix:** send the trip's version (for example an `updatedAt` read with the trip) with the save and refuse a save made from an older version ("Your trip was changed elsewhere. Please check it and save again."). Needs a REQ-1.6 change (edge case "last save wins") and a migration first.
- **Where:** `src/server/trips/updateTrip.ts`, `src/shared/tripApi.ts`, the edit screen.
- **Status:** open (C4 slice 3 review, owner decision 1 Jan 2027).


## B-56: Edit trip: a renamed activity keeps its old type and Plan B mark (decided: reset both)

- **Problem:** the edit form keeps each activity's `type` and `isPlanB` as stored (on purpose, so an untouched row never changes). A row whose name or place the traveller changes keeps them too: today's Plan B "Tropical Park" (indoor, Plan B) renamed to "Cinema Gloria" still shows the Plan B mark; an indoor museum renamed to "Hiking trail" stays indoor, so the day view never shows "Rain likely" for it (`src/lib/dayView.ts`, `src/server/providers/rainLikely.ts`). REQ-1.6 only says identity is kept and Plan B activities "can be edited like any other".
- **Likelihood and impact:** low to medium (renaming a Plan B or changing a place is plausible); labels and the rain warning can be wrong, nothing is lost.
- **Decision (owner, 1 Jan 2027): option B.** When the name or the place of an activity changes in Edit trip, its `type` becomes `unknown` and `isPlanB` becomes false (the card shows no Indoor/Outdoor label, no "Rain likely" and no Plan B badge, like an activity typed in by hand). Changing only the time or the day keeps both. Accepted downsides: a typo fix in the name also resets them; a Plan B changed to an outdoor activity still gets no rain warning (nothing classifies typed activities yet).
- **Proposed fix:** a REQ-1.6 line and a decision log entry first; then the form resets both when `updateActivity` changes the name or a place is picked or typed; unit tests in the reducer/`toTripCandidate` (name change resets, time and day change keep) and a Playwright check on the day view.
- **Where:** `src/lib/tripForm/formReducer.ts`, `src/lib/tripForm/toTripCandidate.ts`.
- **Status:** open, decided (C4 slice 3 second review, stop rule: built in a later task; option B chosen by the owner on 1 Jan 2027).

## B-57: Edit trip: the fresh load counts "a newer reload took over" as loaded

- **Problem:** the edit screen waits for `refreshTrip()` before showing the form (review D1). `reload` in `src/lib/useTrip.ts` answers `true` when a newer reload took over, even if that newer reload is still running or then fails; the form would then start from the old copy (D1 again). Nothing on the edit page starts a second reload today, so it can't happen now.
- **Likelihood and impact:** none today; becomes reachable if a later change mounts anything that calls `refreshTrip` with the edit page.
- **Proposed fix:** let the edit screen load the trip itself (`getTrip`, then `showTrip`), or let `reload` report "taken over" apart from "loaded"; unit test for the ordering.
- **Where:** `src/components/trip-form/edit-trip-screen.tsx`, `src/lib/useTrip.ts`.
- **Status:** open (C4 slice 3 second review, owner decision 1 Jan 2027).

## B-58: Edit trip: a trip deleted on another device gives "Please try again" instead of "doesn't exist"

- **Problem:** when the trip was deleted elsewhere, opening Edit trip shows "We couldn't load your trip. Please try again." and saving shows "We couldn't save your trip. Please try again."; trying again can never work.
- **Likelihood and impact:** low (a trip deleted on another device while this tab is open); nothing is lost, the message is misleading.
- **Proposed fix:** show the not-found state ("This trip doesn't exist or was deleted") on a 404 from the fresh load or the save; Playwright check.
- **Where:** `src/components/trip-form/edit-trip-screen.tsx`, `src/lib/useTrip.ts`, `src/lib/tripForm/saveError.ts`.
- **Status:** open (C4 slice 3 second review, owner decision 1 Jan 2027).

## B-59: Tests: three Edit trip cases have no Playwright spec

- **Problem:** covered by unit tests, server tests and a random sweep, but not through the real screen: (1) editing another field keeps today's Plan B activity with its Plan B mark, type and id; (2) a trip that starts today (start date still editable, today's activity editable, moving the start to tomorrow asks about and deletes today's activity); (3) AC8 checks the locked past card after saving only by the day's count, not its content.
- **Likelihood and impact:** low; a regression would be caught later than it could be.
- **Proposed fix:** add the three specs to `e2e/edit-trip.spec.ts`.
- **Where:** `e2e/edit-trip.spec.ts`.
- **Status:** open (C4 slice 3 second review, owner decision 1 Jan 2027).
