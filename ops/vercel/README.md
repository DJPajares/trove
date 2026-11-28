# Vercel deployment setup

Trove deploys as two Vercel projects connected to the same GitHub repository:

| Project     | Root directory | Purpose                 |
| ----------- | -------------- | ----------------------- |
| `trove`     | `apps/web`     | Next.js web application |
| `trove-api` | `apps/api`     | Fastify API             |

Use the `wonderBots` Vercel team and Git integration. The `main` branch deploys to production. Pull requests and other branches get no Vercel deployment: each project's `vercel.json` sets `git.deploymentEnabled` to build `main` only. To try a branch on Vercel, deploy it by hand with the Vercel CLI, or temporarily add the branch name to that setting. Do not configure GitHub auto-merge or bypass deployment protections.

## Web environment variables

Set these in `trove` for Preview and Production:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `NEXT_PUBLIC_API_URL`
- `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` and `NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID` —
  website-restricted Maps JavaScript key and its vector map ID.
- `AUTH_RECOVERY_SECRET` — server-only recovery receipt signing key; preserve
  separate Preview and Production values.
- `SIGN_UP_DISABLED` and `PLAN_SCORE_DISABLED` — server-only feature switches.
  Keep Plan Score's setting aligned with the API project.

`NEXT_PUBLIC_API_URL` must point to the production API domain (`https://api.trove.wndrhive.com`). This variable belongs to the `trove` web project; it is not consumed by `trove-api`. Values using `NEXT_PUBLIC_` are intentionally browser-visible and must not contain secrets.

## API environment variables

Set these in `trove-api` for Preview and Production:

- `DATABASE_URL` — Supavisor transaction-pooler URL with `schema=trove`.
- `SUPABASE_URL`
- `SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_SECRET_KEY` — API-only key with broad Storage access, used only for
  retryable removal of private trip covers, Memory photos, and reservation
  documents after a trip is deleted. Never configure it on the web project.
- `WEB_ORIGINS` — comma-separated web origins allowed to call the API. Include
  `https://trove.wndrhive.com` and the narrowly scoped
  preview pattern `https://trove-git-*-djpajares-projects.vercel.app`.
- `AI_PROVIDER` — `vertex`.
- `AI_MODEL` — the approved Vertex model identifier.
- `AI_THINKING_LEVEL` — `low`, `medium` (default), or `high` for Gemini 3.8 Flash.
- `AI_TIMEOUT_MS` and `AI_MAX_OUTPUT_TOKENS` — bounded request limits (defaults `120000` and `16384`).
- `GOOGLE_PLACES_API_KEY` and `GOOGLE_ROUTES_API_KEY` — server-only Places API
  (New) and Routes API keys.
- `GOOGLE_VERTEX_PROJECT` and `GOOGLE_VERTEX_LOCATION`.
- `GOOGLE_VERTEX_CLIENT_EMAIL` and `GOOGLE_VERTEX_PRIVATE_KEY` — server-only
  service-account credentials; set both or neither. Preserve private-key
  newlines (escaped `\\n` values are accepted).
- `AI_DISABLED` and `AI_BUDGET_DISABLED` — leave unset normally;
  set either to `1` to stop all AI provider construction and requests.
- `AI_PLANNER_STARTS_PER_MINUTE` — operational burst guard, independent of
  code-defined subscription credits.
- `GOOGLE_PROVIDERS_DISABLED`, `PLAN_SCORE_DISABLED`, and
  `EDITORIAL_IMAGES_DISABLED` — independent provider/feature kill switches.
- `PLAN_LIMITS_DISABLED` — set to `1` on Production and Preview until Plus can
  be bought. It lifts the Free active-trip limit and Plus-only features; AI
  credit limits apply either way (PRD 42).
- `EDITORIAL_IMAGE_HOURLY_BUDGET` — optional editorial-provider request ceiling.
- Rate-limit counters — a Redis database shared by every function instance, so
  limits count per signed-in user or client address rather than per instance.
  Easiest setup: in the `trove-api` project open **Storage → Create Database →
  Upstash for Redis**, choose the free plan and the Singapore region (the API
  runs in `sin1`), and connect it to Production. The integration adds `KV_URL`,
  which the API uses automatically; redeploy afterwards. `RATE_LIMIT_REDIS_URL`
  overrides it if you use a different Redis. With none set, each instance counts
  on its own and production logs a warning. If Redis is unreachable, requests
  are let through rather than refused.
- `ATLAS_USER_AGENT` — the name and contact address Atlas sends to Wikimedia,
  which throttles unidentified clients. `ATLAS_DISABLED` stops guide text.
- `ADMIN_CREDENTIALS` — optional scoped operator credential registry; leave unset
  to keep admin operations disabled. See the
  [entitlement runbook](../../docs/ai/entitlements-runbook.md).
- `CRON_SECRET` — shared secret for scheduled maintenance. Vercel Cron presents
  it as `Authorization: Bearer <value>` to
  `/maintenance/ai-planning-retention` (daily at 03:00 UTC) and
  `/maintenance/trip-media-cleanup` (daily at 03:10 UTC). The latter reports
  attempted, removed, pending, and oldest-pending-age counts without file paths.
  Both routes refuse callers while the secret is unset. Cron schedules are not
  exact execution-time guarantees.
- `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, and
  `VAPID_SUBJECT` — API-only Web Push credentials. The public key is
  returned by an authenticated API endpoint; the private key stays on the API.
- `NOTIFICATION_DISPATCH_SECRET` — separate secret for Supabase Cron's
  one-minute `POST /maintenance/notification-dispatch`. Do not reuse
  `CRON_SECRET` or expose it to the web project. See
  [`docs/notifications/dispatch-runbook.md`](../../docs/notifications/dispatch-runbook.md).

To move every Google value to a new Google Cloud account, follow
[`docs/google-cloud-account-switch.md`](../../docs/google-cloud-account-switch.md).

Before launching AI-assisted trip creation to signed-in users, work through
[`docs/ai/launch-runbook.md`](../../docs/ai/launch-runbook.md): production Vertex
credentials and budget, the retention secret, dashboards, alerts, the kill-switch
drill, and the browser pass.

Do not add `SHADOW_DATABASE_URL` to Vercel. It is reserved for isolated migration development and must never point at the shared database.
`DIRECT_URL` is likewise only for Prisma commands and is not required by the deployed API.
AI credentials belong only to `trove-api`; never add them to the web project or
prefix them with `NEXT_PUBLIC_`. The gateway logs only content-free generation
metadata and never logs prompts, generated objects, credentials, or raw provider
responses.

## Environment-name cutover

Application environment names no longer include the `TROVE_` prefix. Remove
only that segment when migrating existing keys; retain `NEXT_PUBLIC_` on the
browser-visible API URL. Defaults, parsing, and scopes are unchanged, and the
updated code does not read legacy names. Editable entries retain their values.
The approved Sensitive-entry replacements below are the only value changes.

1. Update code and rename local dotenv keys together. Preserve values, quoting,
   multiline secrets, and existing file precedence. Restart local API/web
   processes so they load the renamed keys.
2. Validate locally before changing hosted settings. Inspect each project's
   keys and reject destination-name collisions. Rename editable Vercel entries
   in place by ID, sending only the new key, so values, types, environment
   targets, and branch/custom-environment scopes remain intact. Vercel rejects
   key changes for entries marked Sensitive. Create replacements with the exact
   values from their secure source when available, preserving Sensitive type
   and scope. If the originals are unavailable, obtain explicit approval for
   replacement values before proceeding. For this cutover, the owner approved
   independent 256-bit `AUTH_RECOVERY_SECRET` replacements for Preview and
   Production on `trove`, plus a `WEB_ORIGINS` replacement for API
   Preview/Production containing exactly
   `https://trove.wndrhive.com,https://trove-git-*-djpajares-projects.vercel.app`.
   Keep the old Sensitive entries until replacements are verified, then remove
   them. Correct stale configuration comments without changing their values.
3. Verify hosted key names and scopes without exposing values, then push the
   updated task branch for its Git-triggered preview. Subsequent builds must
   use the updated code. Keep older branches from rebuilding during the
   cutover; coordinate the reviewed merge and production release with a human.
   Settings changes affect subsequent deployments, not running deployments.
4. Rebuild the web project to inline `NEXT_PUBLIC_API_URL`, and rebuild the API
   with its renamed settings during the approved release. Verify authenticated
   requests, allowance display, recovery configuration, and feature switches.

For rollback, reuse a previous deployment with its original configuration.
Before rebuilding older code, restore its expected environment names and
configuration first; do not rebuild an older revision with only the new keys.
Unavailable Sensitive values cannot be reconstructed, so reuse the existing
previous deployment rather than rebuilding it. Never copy credentials into a
PR, command argument, build log, or public variable.

Recovery-key rotation takes effect when the updated web deployment is released.
Receipts signed with the old key then fail verification, including any recovery
flow started within the previous one-hour receipt window. Those users must
request a fresh recovery link. This does not rotate Supabase credentials or
normal session tokens. Local development keeps its independent signing key.

`ENVIRONMENT=production` remains a separate safety confirmation for local
production-operation scripts, not a replacement for `NODE_ENV`. Keep
`POSTGRES_PORT` in Docker configuration, `SEED_USER_ID` in the seed environment,
`ENTITLEMENTS_TEST_DATABASE_URL` in isolated tests, and `ADMIN_API_URL` /
`ADMIN_TOKEN` in operator tooling. These are not browser configuration.
Supabase Vault identifiers and application/database resource names are not
environment keys and retain their existing names.

## Supabase Auth URLs

In Supabase Auth URL Configuration, preserve all existing entries and add:

- `https://trove.wndrhive.com/auth/callback`
- `https://*-djpajares-projects.vercel.app/**`

Set the production Site URL to `https://trove.wndrhive.com`. Do not add API URLs as Auth callback URLs.

## Database migrations and private media cleanup

Use the [database guide](../../packages/db/README.md#workflow) for production
migrations. For the private trip-media cleanup rollout, apply the committed migration first.
Then configure `SUPABASE_SECRET_KEY` and `CRON_SECRET` on `trove-api`, deploy the
API with its daily cron, and verify the guarded
`/maintenance/trip-media-cleanup` response reports a healthy `pending` count and
`oldestPendingAgeSeconds`. The route accepts `Authorization: Bearer <CRON_SECRET>`
and returns 503 while the Storage key is missing; queued paths remain intact.
The immediate post-delete attempt is best effort, and daily cron execution is
not an exact-time guarantee. Production migration and deployment require human
approval.

## Editorial image reconciliation

Editorial image maintenance is an operator utility, separate from trip and
itinerary requests. Its default mode only reports outdated image collections:

```bash
pnpm editorial-images:reconcile
pnpm editorial-images:reconcile:prod
```

Add `--apply` to invalidate selected collections without calling Pexels, or
explicitly add `--refresh --apply` for serial, paced, capped active refresh:

```bash
pnpm editorial-images:reconcile -- --apply
pnpm editorial-images:reconcile:prod -- --refresh --apply --limit 5
pnpm editorial-images:reconcile -- --help
```

Use `--category`, `--place-id`, `--cursor`, or `--all` to narrow or resume a run.
Production reconciliation loads `.env.production`; active refresh also requires
`PEXELS_API_KEY` in that file.

## Atlas

Atlas (PRD 40) keeps its countries and guides permanently in the database.
Deploying it takes three steps, in this order.

1. **Set `ATLAS_USER_AGENT` on `trove-api`.** In Vercel, open the `trove-api`
   project, then Settings, then Environment Variables, and add
   `ATLAS_USER_AGENT` for Production. The value names Trove to Wikimedia and
   gives a way to reach you, for example
   `TroveAtlas/1.0 (https://your-domain.example; you@example.com)`. It is not a
   secret; Wikimedia throttles clients without one, and throttled guides show a
   "try again" message until they can be read. For local development, put the
   same line in the root `.env`.
2. **Apply the migration** from your terminal, as for any release:
   `pnpm db:migrate:prod` (see the [database guide](../../packages/db/README.md#workflow)).
   It creates `atlas_countries` and `atlas_guides` and stores all 200 countries
   with their typical conditions, so Atlas works as soon as the API deploys.
3. **Optional: store every guide up front.** Without this, each guide is read
   from Wikivoyage the first time anyone opens it, then kept. To fill them all
   at once, add `ATLAS_USER_AGENT` to the root `.env.production` (the same file
   `db:migrate:prod` reads) and run from the repository root:

   ```bash
   pnpm atlas:sync:prod -- --guides
   ```

   It checks that `.env.production` targets production, makes about 200
   paced Wikivoyage requests (around ten minutes), and prints a code per
   country, `?` marking any it could not read this time. Run it again to fill
   those in; stored guides are skipped. Add `--refresh` to check every stored
   guide for a newer revision.

Run `pnpm atlas:sync -- --guides` (without `:prod`) to do the same against the
database in your root `.env`, such as a local or development database that has
had `pnpm db:migrate:deploy`. Once a year, `pnpm atlas:sync:prod` without
`--guides` refreshes the countries' typical conditions with the latest
complete year. `ATLAS_DISABLED=1` on `trove-api` stops guide text without
affecting the country list.

