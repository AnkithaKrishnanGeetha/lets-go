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
