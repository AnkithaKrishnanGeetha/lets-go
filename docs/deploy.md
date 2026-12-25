# Let's Go? - Deploy runbook

How the live app is deployed, how database changes reach the cloud, and what to do when something goes wrong. For the owner and anyone helping who knows Git and GitHub. This file holds **no secrets**: connection strings, keys and passwords live only in the password manager, Vercel and GitHub. Background for every decision is in `docs/implementationplan.md` (task 12).

## 1. How deploys work

| What | When | Where it goes |
|---|---|---|
| **CI** (`.github/workflows/ci.yml`) | every pull request and every push to `main` | checks only (lint, types, tests, build, secret scan, audit); deploys nothing |
| **App** (Vercel) | every push to any branch | branch → its own **preview** (`lets-go-git-<branch>-akg-f31f.vercel.app`); `main` → **production** (https://lets-go-black.vercel.app). Functions run in Frankfurt (`vercel.json`) |
| **Database** (`.github/workflows/migrate.yml`) | a merge to `main` that changes `drizzle/` (or the workflow file), or "Run workflow" | first the preview database, then production, each with a ledger check before and after |

| Environment | App | Database (Supabase, Frankfurt) | GitHub environment for migrations |
|---|---|---|---|
| Production | https://lets-go-black.vercel.app | `lets-go` (`jwpohdzekfylscloksfh`) | `db-production` |
| Preview | one URL per branch | `lets-go-preview` (`ustyruoxbblztrvdrozd`), test data only | `db-preview` |
| Local | http://localhost:3000 | Supabase CLI in Docker (`supabase start`) | none (`npm run db:migrate`) |

**Vercel variables** (separate values for Production and Preview; names as in `.env.example`, never `NEXT_PUBLIC_`): `DATABASE_URL`, `DATABASE_CA_CERT`, `SHARE_TOKEN_SECRET`, `GOOGLE_MAPS_API_KEY`, `LOG_LEVEL`, `PLAN_B_ENABLED`, `RATE_LIMIT_SECRET`, `RATE_LIMIT_PLAN_B_MAX`, `RATE_LIMIT_PLACES_MAX`.

**GitHub environments** `db-preview` / `db-production` (Settings → Environments): limited to the branch `main`, admin bypass off; secrets `DATABASE_URL` + `DATABASE_CA_CERT`, variable `EXPECTED_PROJECT_REF`.

## 2. Making a database change (the two-PR rule)

1. **Migration PR:** edit `src/server/db/schema.ts` → `npm run db:generate` (for hand-written SQL: `npm run db:generate -- --custom --name=<short_name>`) → `npm run db:migrate` on the local database → `npm run check`. The PR contains the migration and **no code that uses it**. Migrations only add (new columns nullable or with a default); removing comes later, in its own migration.
2. **Merge it.** The migration workflow applies it to preview, then production (section 3). Wait until the run is green.
3. **Code PR:** only now open (or merge) the PR whose code uses the new columns or tables. Its preview finds the new schema.

Never put a migration and the code that relies on it in one PR: its preview would run against the old schema, and in production Vercel could deploy the code before the database is migrated.

## 3. Watching and re-running the migration workflow

- **Where:** repo → **Actions** → **Migrate databases** (direct: `…/actions/workflows/migrate.yml`). If it is missing from the left list right after a first run, hard-reload (`Cmd+Shift+R`).
- **A run:** two jobs, `migrate-preview` → `migrate-production`. Production starts only when every preview step succeeded; "skipped" on production means preview failed.
- **Each job's steps:** connection settings → ledger before migrating → apply migrations → ledger after. Good log lines:
  - `ledger ok before migrating on <project ref>: 12 rows, 1 pending`
  - `[✓] migrations applied successfully!` (also printed when nothing was pending)
  - `ledger ok on <project ref>: 13 rows`
- **Re-run:** on the workflow page, **Run workflow** → branch `main` → **Run workflow**. Always safe: applied migrations are skipped. A run started on any other branch is refused by the environments (expected).
- **Check in the database itself (optional):** Supabase → project → SQL Editor → `select count(*) from drizzle.__drizzle_migrations;`
- **Failure email:** GitHub emails you when a run fails. No email after a green run is normal.

## 4. When something fails

**The migration workflow is red.** Open the red step:

| Red step | Meaning | Fix |
|---|---|---|
| Check … connection settings | `DATABASE_URL must end with ?sslmode=verify-full…`: the secret has another option, a typo or a `#`. `… not for the project in EXPECTED_PROJECT_REF`: secrets swapped or copied between environments. `DATABASE_CA_CERT is not set`: secret missing | Settings → Environments → the environment → edit the secret (paste from the password manager) → re-run |
| Check … ledger before migrating, with `DATABASE_CA_CERT is not a PEM certificate` | the CA secret is half pasted or holds several certificates | paste the whole certificate again (from `-----BEGIN CERTIFICATE-----` to `-----END CERTIFICATE-----`), re-run |
| Check … ledger before migrating | `cannot read the migration ledger … (code)`: no connection (paused project, wrong password `28P01`, certificate problem). `ledger mismatch before migrating … at row N (hash / created_at / extra)`: the database's history differs from the repo. **Nothing was applied** | Connection: see "paused" below or fix the secret, then re-run. Mismatch: stop and investigate (someone migrated by hand, or a migration file was edited after it was applied); do not re-run until it is understood |
| Apply migrations | the SQL failed. **Nothing from this run was applied on that database**: Drizzle runs all pending migrations of a run in one transaction and rolls it back | **Failed on preview** (production untouched): correct the **failed migration file itself** in a new PR; never add a follow-up migration instead (it would never run, because the failed one is still pending and runs first). Then reset your local database (`supabase db reset`, which deletes all local data, then `npm run db:migrate`), merge, the workflow runs again. **Succeeded on preview, failed on production** (for example real data breaks a new constraint): stop. Do not edit the file (preview's ledger would no longer match). Decide by hand, for example fix the production data in the Supabase SQL editor, write a note in `docs/implementationplan.md`, then re-run |
| Check … migration ledger (after) | the migration ran but the ledger does not match | Stop and investigate before merging anything else |

**The daily uptime check is red** (email "Run failed: Uptime check"). Open `/api/v1/health` yourself: `ok` again → it was a short blip, nothing to do (re-run with **Run workflow** to be sure). `503` → the database does not answer: check "Supabase project paused" below, then the Vercel logs for `health_check_failed` and its `errorCode` (section 9). No answer or a Vercel error page → the app itself is down: check Vercel → **Deployments**, roll back if the last deploy broke it (below).

**Supabase project paused.** The Free plan pauses a project after about 7 days without activity; the app then fails to load trips and the workflow cannot connect. Supabase dashboard → the project → **Restore project**, wait until it is active (a few minutes), reload the app, re-run the workflow if a run failed.

**App broken after a deploy.** Vercel → project → **Deployments** → the last good production deployment → **⋯** → **Instant Rollback**. Production serves the old version within seconds. Then fix forward with a new PR; after it is merged, promote it: after an Instant Rollback Vercel **keeps serving the rolled-back deployment** and no longer switches production automatically, until you promote a new deployment (**⋯** → **Promote**) or click **Undo Rollback**. **The database is never rolled back**: migrations only add, so the older app version still works with the newer schema.

**Plan B or the places search answers "too many requests".** The rate limits (section 6) were reached; they reset after 10 minutes (Plan B, per trip) or 1 minute (places search, per caller).

## 5. Emergency path: migrating a cloud database by hand

Only when **all three** hold: a migration is merged, the workflow **cannot run** (for example a GitHub Actions outage or a broken workflow file), and waiting would break production. A red run caused by a wrong secret or a paused project is **not** an emergency: fix the cause and re-run.

1. Up-to-date checkout of `main` (`git switch main && git pull`), `npm ci`.
2. In your own terminal, from the repo folder, for the **preview** database first (`REF=ustyruoxbblztrvdrozd`, as in the block). The connection string goes into one process only (never a file, never shell history). The first lines repeat the workflow's checks, so nothing connects with a weak or wrong string:
   ```zsh
   (
     REF=ustyruoxbblztrvdrozd
     CA="<path to the Supabase CA file>"
     read -rs "DB?Connection string for $REF (from the password manager): "; echo
     if [ "${DB#*\?}" != "sslmode=verify-full" ] || [[ "$DB" == *"#"* ]]; then
       echo "The string must end with ?sslmode=verify-full and have no other options"; exit 1
     fi
     if [[ "$DB" != *"://postgres.${REF}:"* ]]; then echo "This string is not for project $REF"; exit 1; fi
     export DATABASE_CA_CERT="$(cat "$CA")" EXPECTED_PROJECT_REF="$REF"
     DATABASE_URL="$DB" LEDGER_CHECK=before npm run db:check-ledger &&
     DATABASE_URL="$DB&sslrootcert=$CA" node --conditions=react-server node_modules/drizzle-kit/bin.cjs migrate &&
     DATABASE_URL="$DB" npm run db:check-ledger
   )
   ```
   `<path to the Supabase CA file>` is the absolute path of your local copy of Supabase's root CA (kept outside the repo; the same certificate as `DATABASE_CA_CERT`). The path must not contain spaces or `+ & # %` (drizzle-kit reads it from the connection string). Supabase's dashboard copies the pooler string **without** `?sslmode=verify-full`: add it, otherwise the check stops you (without it, drizzle-kit would connect unencrypted).
3. Only if all three commands succeeded: run the same block again with `REF=jwpohdzekfylscloksfh` and the **production** string.
4. Afterwards: a short note in `docs/implementationplan.md` (date, why, what was applied, both ledger results). The next normal workflow run must report `0 pending` on both databases.

## 6. Changing settings

**Vercel variables:** Vercel → project → **Settings** → **Environment Variables** → edit the entry for Production or Preview (they are separate). A change takes effect only after a new deployment: Deployments → the latest production deployment → **⋯** → **Redeploy** (previews pick it up on their next build or a redeploy).

| Setting | Values | Notes |
|---|---|---|
| `PLAN_B_ENABLED` | `true` = Plan B on; anything else = off ("Plan B is not available yet.") | `true` in both environments since 12c |
| `RATE_LIMIT_PLAN_B_MAX` | Plan B requests per trip per 10 minutes; unset = 10 | `50` in both since 12c (mentor period, B-12) |
| `RATE_LIMIT_PLACES_MAX` | places searches per caller per minute; unset = 60 | `300` in both since 12c (mentor period, B-12) |

An invalid number (empty, `0`, text) falls back to the default, so a typo never switches a limit off.

**System dashboard key** (`ADMIN_KEY_HASH`, REQ-5.2). Vercel keeps only the **hash** of the owner key; the key itself lives only in your password manager.

1. Create the key with the password manager's generator: at least 32 characters, letters, digits and symbols only (no spaces, no emoji), and save it there.
2. Make its hash in your own terminal. The key is read by a hidden prompt, so it never lands in the shell history or on the screen:

```zsh
(
  read -rs "KEY?Owner key (paste from the password manager): "; echo
  printf %s "$KEY" | shasum -a 256 | cut -c1-64
)
```

3. Put the 64 characters into `ADMIN_KEY_HASH` (section 6, Vercel variables) and redeploy.

Use a different key for Production and Preview. Not set (or not 64 hex characters) = the dashboard is off and `/api/v1/admin/system` answers 404.

**Changing the key (rotation).** A new hash + redeploy makes the **new** deployment accept only the new key. But **every older deployment keeps the variables it was built with**: its own address (`lets-go-<id>-….vercel.app`, Deployments list, also old previews) still accepts the old key, and an **Instant Rollback** to such a deployment brings the old key back. To retire the old key:

1. Vercel → **Deployments** → delete every deployment built before the rotation that you do not need as a rollback target (**⋯** → **Delete**). Previews you no longer need can go too.
2. For older deployments you keep: switch **Vercel Authentication** on (Settings → **Deployment Protection**; it covers every deployment address except the production domain; off for previews during the mentor period, B-40), or accept that they still take the old key until you delete them.
3. Check that the old key no longer works, on production and on each older address that is still reachable. It should answer **404**. The key is again read by a hidden prompt and sent through standard input, so it is not in the history or the process list:

```zsh
(
  read -rs "KEY?OLD owner key: "; echo
  read -r "URL?Address (https://…): "
  printf 'Authorization: Bearer %s\n' "$KEY" |
    curl -s -o /dev/null -w '%{http_code}\n' -H @- "$URL/api/v1/admin/system"
)
```

**Preview protection:** Vercel → project → **Settings** → **Deployment Protection** → **Vercel Authentication** (on = only you can open previews; **off** for previews since 12c, for the mentor period, B-40). **Git Fork Protection** stays on.

**Google key:** Google Cloud console → **APIs & Services** → **Credentials** (key restrictions: only Places API (New) and Routes API), → each API → **Quotas** (daily caps), and **Billing** → **Budgets & alerts**. Usage: **APIs & Services** → **Metrics**. Production and Preview share the key for now (B-36).

## 7. Smoke-test checklist

Run on the live URL after a deploy that matters, at phone width (390 px, browser device mode or a phone) and at laptop width.

1. Open `/api/v1/health` on the live URL → `{"status":"ok","database":"ok"}` (section 9).
2. Landing page → **Create trip**: destination from the list, today within the trip dates, one activity with a time later today → **Save trip**.
3. The **owner link** opens the trip; reload works. Region: browser dev tools → Network → the request to `/api/v1/trips/…` → response header `x-vercel-id`, for example `cdg1::fra1::abc12-…`: the part **just before the request ID** must be `fra1` (the first part is only the nearest edge location).
4. **Share** tab → open the **share link** in a private window: read-only view, no Share/Settings tabs.
5. **Plan B:** "Change of plan?" on today's page →
   - Plan B off: "Plan B is not available yet."
   - Plan B on: pick a reason → options appear (2–3 checked places). Test before about 20:00: later every place fails the "arrive before 22:00" check (B-32). The full flow (Choose this → Confirm → "Plan B" + toast, Cancel, Show other options) is part of the detailed hand check in task 16.
6. **Preview** (when it matters, for example after changing Preview variables): open a preview URL in a private window. While preview protection is off (B-40) it opens **without a Vercel login**; repeat step 5 there. Its trips go to `lets-go-preview`, never to production.
7. Copy each test trip's **owner link** for the cleanup.

**Removing test trips** (the app has no delete yet; task 15 adds it). In your own terminal, from the repo folder, once per environment:

```zsh
(
  read -rs "DB?Connection string (from the password manager): "; echo
  read -r "TOKENS?Owner links or tokens, comma-separated: "
  DB="$DB" TOKENS="$TOKENS" CA="<path to the Supabase CA file>" \
  node --input-type=module -e '
    import { createHash } from "node:crypto";
    import { readFileSync } from "node:fs";
    import postgres from "postgres";
    const tokens = process.env.TOKENS.split(",").map((t) => t.trim().replace(/^.*\/trips\//, "").split(/[/?#]/)[0]).filter(Boolean);
    const hashes = tokens.map((t) => createHash("sha256").update(t).digest("hex"));
    const sql = postgres(process.env.DB, { ssl: { ca: readFileSync(process.env.CA, "utf8"), rejectUnauthorized: true }, max: 1 });
    const [before] = await sql`select count(*)::int as n from trips`;
    const gone = await sql`delete from trips where owner_token_hash = any(${hashes}) returning id`;
    const [after] = await sql`select count(*)::int as n from trips`;
    console.log(`links given ${tokens.length}, trips before ${before.n}, deleted ${gone.length}, after ${after.n}`);
    await sql.end();'
)
```

Replace `<path to the Supabase CA file>` as in section 5. You may paste whole owner links; the script keeps only the token. **`deleted` must equal `links given`**: a lower number means a link was wrong or that trip is in the other environment's database. Deleting a trip also deletes its activities and Plan B requests (cascade). The anonymous events stay on purpose (decision O1): note the test date, so the month-one count of real trips can leave them out.

## 8. Temporary settings to undo after the mentor period

| Setting | Now | Undo | Backlog |
|---|---|---|---|
| Rate limits | `RATE_LIMIT_PLAN_B_MAX=50`, `RATE_LIMIT_PLACES_MAX=300` in Production and Preview | delete both variables in both environments (defaults 10 and 60 apply again), redeploy production; previews pick it up on their next build or a redeploy | B-12 |
| Preview protection | Vercel Authentication off for previews | Deployment Protection → Vercel Authentication on (previews), check a preview asks for a login | B-40 |

After undoing, set the backlog items to fixed.

## 9. Monitoring: health check, uptime check, logs

**Health endpoint.** `GET /api/v1/health` (REQ-5.1) asks the database `select 1` and answers within about 5 seconds:

| Answer | Meaning |
|---|---|
| 200 `{"status":"ok","database":"ok"}` | the app runs and its database answers |
| 503 `{"status":"unavailable","database":"failed"}` | the database failed or took longer than 5 seconds (paused project, wrong secret, certificate problem); the reason is only in the log |
| no answer / Vercel error page | the app itself is down |

It is public, needs no token and has no rate limit (B-41). It never shows trip data or error details.

**Daily uptime check.** The workflow `.github/workflows/uptime.yml` calls the production health endpoint every day at about 06:17 UTC. If it does not get a 200 with `"status":"ok"`, the run fails and GitHub emails the owner (GitHub → Settings → Notifications → **Actions**: keep "Email" and "Only notify for failed workflows" on). Check by hand: GitHub → **Actions** → **Uptime check** → **Run workflow**. GitHub pauses scheduled workflows in a public repository after 60 days without repository activity (no push, pull request or issue) and warns by email first: **Actions** → **Uptime check** → **Enable workflow**. Only production is checked; the preview database `lets-go-preview` is checked by hand, and it is not yet confirmed that the daily check keeps the Supabase Free project from pausing (B-42).

**Reading the Vercel logs.** Vercel → project → **Logs** (choose Production or Preview). Each line is one JSON event without trip content. Useful filters:

- **Level: Error** shows only failures.
- Search an event name: `route_failed` (a route answered 500; `file` and `function` name where), `health_check_failed` (the health check failed), `"ok":false` (an `exit` line of a provider or engine function that failed; `file` names it, for example `providers/places.ts`).
- Search a `requestId` to see every line of one request (Plan B runs log their steps under one ID). For more detail set `LOG_LEVEL=debug` for a while (section 6) and redeploy.

What an `errorCode` means:

| errorCode | Meaning | Fix |
|---|---|---|
| `ENOTFOUND`, `ECONNREFUSED`, `ETIMEDOUT`, `TimeoutError` | the database host does not answer: project paused or restoring, or a wrong host in `DATABASE_URL` | "Supabase project paused" (section 4); otherwise check the variable (section 6) |
| `Error` | a required server variable is missing, for example `DATABASE_URL` | set it in Vercel (section 6) and redeploy |
| `28P01` | wrong database password | paste `DATABASE_URL` again from the password manager (section 6) |
| `database_ca_missing`, `database_ca_invalid` | `DATABASE_CA_CERT` missing or not one whole PEM certificate | paste the whole certificate again (section 6) |
| `SELF_SIGNED_CERT_IN_CHAIN`, `UNABLE_TO_VERIFY_LEAF_SIGNATURE`, `ERR_TLS_CERT_ALTNAME_INVALID` and other TLS codes | the database certificate does not match `DATABASE_CA_CERT` or the host | check the CA is Supabase's root CA and the URL is the session pooler |
| `google_…`, `weather_…` | an outside provider failed; the app still works without it where it can | check the Google key and quotas (section 6) or wait |

**System dashboard.** Open `/system` on the live URL (or tap **System** in the footer of any page), enter the owner key (from the password manager), **Show**. It shows the database status and answer time ("Database unavailable" if the database does not answer within 5 seconds), migrations applied (with the creation date of the latest), trips stored and due for deletion within 7 days, a 14-day bar graph of trips saved and Plan B requests (UTC days), Plan B totals and the configured rate limits. Counts only, no trip content. "Wrong key" also appears when `ADMIN_KEY_HASH` is not set in that environment (section 6). The key stays only in the page's memory: a reload asks for it again. Failures are logged as `system_status_failed` with an `errorCode` (table above).
