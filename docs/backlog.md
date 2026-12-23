# Backlog (known problems and small improvements)

Backlog items for things found in reviews that are real but not fixed now (rare, harmless or waiting on another task). Follow-ups that are planned work stay in `docs/implementationplan.md` (section "Follow-ups"); backlog items here are problems to fix or consciously accept.

**Rules**

- One row per item, ID `B-<number>`, never reused. Status: `open`, `in progress`, `fixed` (with the PR) or `accepted` (with the reason).
- Say where it was found, what goes wrong, how likely it is, and the proposed fix.
- A task that fixes an item names it in its PR text and sets the status here. Do not delete closed items.
- Add an item only after the owner agrees not to fix it in the current task (CLAUDE.md §14.8).

| ID | Found in | Area | Status |
|---|---|---|---|
| B-1 | PR #32 review (task 11b) | Plan B refresh + rate limit | open |
| B-2 | PR #32 review (task 11b) | Rate-limit retention | open |
| B-3 | Review of task 11c | Plan B accept: repeat returns the wrong activity | fixed (task 11c rework) |
| B-4 | Review of task 11c | Plan B accept: `now.day` not tied to the request's day | open |
| B-5 | Re-review of task 11c | Plan B accept: `Bearer` scheme is case-sensitive | open |
| B-6 | Re-review of task 11c | Plan B accept: session-state queries not scoped by trip ID | open |
| B-7 | Re-review of task 11c | Plan B accept: a missing request in the chain splits the session | open |
| B-8 | PR #33 review (task 11c) | Refresh-chain walk and Postgres error unwrap are copied | open |
| B-9 | Owner idea (23 Dec 2026) | Open decision: containerisation in Docker (for learning) | open (decision) |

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
- **Status:** open. Target: a later release.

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
