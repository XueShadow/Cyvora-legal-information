# Render Deployment Guide

## Current verification state (read-only audit, 2026-12-06)

| Area | State |
|---|---|
| Git branches | Production `render.yaml` targets `main`. The local staging Blueprint now targets `work/website-readiness-staging`; this correction is uncommitted, so the remote staging branch still contains the previous `main` target. Remote `main` is `30754f85`; remote staging is `f689715b`. |
| Render dashboard | **NOT VERIFIED.** Render CLI and authenticated dashboard/API access were unavailable. Service existence, branch, deployment commit, environment-variable names, Secret Files, Cron schedule, and Cron history cannot be confirmed. |
| Public website | Homepage, support, feedback, download, FAQ, security, compatibility, releases, legal center, privacy draft, and terms draft returned HTTP 200. No form was submitted. |
| Public health | `/api/health/live` returned 200 (`alive`); `/api/health` returned 503 (`unavailable`). App and worker DB connections are unavailable; TLS config flags are enabled, but certificate-verified sessions and identities were not verified. |
| Worker observability | The read-only worker health function returned zero recent records; `website_worker_heartbeat` has zero rows. No heartbeat has been persisted in this database. The reason the Cron has not recorded one cannot be distinguished without Render Cron logs. |
| Supabase roles and grants | Read-only checks confirmed separate LOGIN identities, NOLOGIN privilege roles, no elevated role flags, and the intended app/worker function boundaries. Direct private-table access is denied. Neither login role had an active session at the query time. |
| Supabase migration ledger | 41 ledger rows; 45 canonical migration files in the parent repository; six website migrations here. Five canonical migrations are absent by name, and the worker-observability migration name is duplicated. See [DATABASE_MIGRATIONS.md](./DATABASE_MIGRATIONS.md); no migration was run. |
| Upstash | One active free database was visible in the authorized Upstash account; a separate staging resource and its Render mapping are unverified. Live readiness reported Redis `ready`, while feedback rate-limit configuration was `unavailable`. |
| SMTP | Production authentication/delivery are not verified. The staging Web Blueprint contains no SMTP variables and code blocks staging email even if residual SMTP values are present. No email was sent. |
| Deployment activity | No deployment, Render change, database mutation, worker execution, or email delivery occurred in this audit. |

The staging Cron plan is `starter` and may incur charges. The staging
Blueprint is source configuration only; it does not prove that the external
services or isolated staging dependencies exist.

## Historical Render observation (2026-12-04)

A prior account-side import attempt stopped at a payment-information gate.
That observation is historical and was not rechecked through Render during
the current audit. A previous health response also differed from today's
response. Use the current status table above and verify all account-side state
in the Render dashboard before provisioning or changing anything.

The production Blueprint declares `DATABASE_URL`, `DATABASE_WORKER_URL`,
`DATABASE_SSL`, `DATABASE_WORKER_SSL`, `UPSTASH_REDIS_REST_URL`,
`UPSTASH_REDIS_REST_TOKEN`, `SMTP_*` and recipient variables, and
`NOTIFICATION_WORKER_*` variables. The staging Blueprint uses separate
`DATABASE_EXPECTED_*` values and contains no SMTP variables. These are source
definitions, not evidence that live Render services contain approved values.

Both Cron blueprints specify `*/5 * * * *` and run
`node scripts/retry-notifications.mjs` from the repository root. The
production Cron requires the dedicated worker URL, worker TLS flag, CA path,
SMTP connection settings, sender, and recipients. The staging Cron is
non-delivery-only and receives no SMTP credentials. The blueprints are source
configuration only; they do not prove those values or the Cron service exist
in Render. The latest live health response reports the scheduler unconfigured
and worker connection unavailable, so confirm the actual Cron service and its
environment in Render before any controlled staging execution.

The staging configuration starts with `TRUSTED_PROXY=false` and
`NOTIFICATION_WORKER_SCHEDULER=false`. Readiness now checks both live Redis
connectivity and whether the feedback rate limiter is configured; a healthy
Redis ping alone is insufficient. There is no CAPTCHA integration.

Do not treat a successful local build or a valid environment-variable shape as
proof that any external provider is operational.

## Render service setup

1. Connect the GitHub account that can access `XueShadow/Cyvora-legal-information`.
2. In Render, choose **New → Blueprint**, select this repository and `main`,
   then import the root `render.yaml`.
3. Keep the Web Service and notification Cron Job as separate services. Do not
   run the worker from the Next.js server.
4. The Node runtime is pinned to Node 22 through `.nvmrc` and `package.json`.
5. The Web Service runs `npm ci && npm run check:deployment && npm run build`,
   then `npm start`. The preflight runs during the build because Render's free
   web tier does not support `preDeployCommand`.
6. Render health checks use `/api/health/live`. This endpoint checks only that
   the web process can answer requests. `/api/health` is the readiness report
   and returns 503 unless all required dependencies and worker signals are
   ready.
7. Select Singapore in the Render dashboard if available. The Blueprint does
   not pin a region; compare staging latency to the isolated staging database.

The Web Service is configured for Render's free plan to avoid an implicit
paid web tier for staging. Render documents Cron Jobs as billed by active
runtime with a minimum monthly charge per Cron service. Review the current
price and approve that charge before importing/provisioning the Cron Job; no
service has been created here.

Historical note: a prior import attempt detected the root `render.yaml` and
stopped at a payment-information gate before configuration review. Current
account billing, Blueprint, and service state are not verified; do not infer
that the same gate or service state still applies.

## Environment variables

Set secrets through Render's secret/environment-variable UI. Do not put
credentials in source control or any `NEXT_PUBLIC_` variable. The Render
Blueprint uses `sync: false` for operator-supplied values.

| Variable | Required | Web Service | Cron Job | Purpose |
|---|---|---|---|---|
| `NODE_ENV` | Platform-managed | Yes | Yes | Node/Next runtime mode; Render should set production mode. |
| `NEXT_PUBLIC_SITE_URL` | Yes | Yes | No | Canonical HTTPS website origin. |
| `DATABASE_URL` | Yes | Yes | No | Dedicated `cyvora_app_login` PostgreSQL identity. |
| `DATABASE_SSL` | Yes | Yes (`true`) | No | Require certificate-verified PostgreSQL TLS. |
| `DATABASE_SSL_CA_CERT_PATH` | Yes | Yes | Yes | Path to the uploaded Supabase root CA Secret File. |
| `DATABASE_WORKER_URL` | Yes | Yes | Yes | Separate `cyvora_worker_login` notification-worker identity. |
| `DATABASE_WORKER_SSL` | Yes | Yes (`true`) | Yes (`true`) | Require certificate-verified worker PostgreSQL TLS. |
| `SMTP_HOST` | Yes | Yes | Yes | SMTP host from the configured provider. |
| `SMTP_PORT` | Yes | Yes | Yes | Provider SMTP port (valid range `1`-`65535`). |
| `SMTP_SECURE` | Yes | Yes | Yes | `true` for implicit TLS; `false` requires STARTTLS. |
| `SMTP_USER` | Yes | Yes | Yes | SMTP username from the provider. |
| `SMTP_PASSWORD` | Yes, secret | Yes | Yes | SMTP credential, stored only in Render secrets. |
| `FEEDBACK_FROM_EMAIL` | Yes | Yes | Yes | Sender address authorized by the SMTP provider. |
| `FEEDBACK_TO_EMAIL` | Yes | Yes | Yes | Monitored feedback inbox; may be Gmail. |
| `SECURITY_REPORT_TO_EMAIL` | Yes | Yes | Yes | Restricted security-report inbox; may be Gmail. |
| `UPSTASH_REDIS_REST_URL` | Yes | Yes | No | Upstash HTTPS REST URL for rate limiting. |
| `UPSTASH_REDIS_REST_TOKEN` | Yes, secret | Yes | No | Upstash server-side REST token. |
| `TRUSTED_PROXY` | Yes | Yes | No | Boolean. Keep `false` until the staging forwarding chain is verified; feedback then remains fail-closed. |
| `TRUSTED_PROXY_HOPS` | Conditional | Yes | No | Required when proxy trust is enabled; set only from verified forwarding-chain evidence. |
| `NOTIFICATION_WORKER_SCHEDULER` | Yes | Yes | No | Keep `false` initially. Set `true` only after the staging Cron Job is scheduled and independently exercised. |
| `NOTIFICATION_WORKER_HEARTBEAT_MAX_AGE_MINUTES` | Yes | Yes | No | Maximum age for a successful worker heartbeat; use 30 unless operations require another value. |
| `NOTIFICATION_WORKER_STAGE` | Yes | No | Yes | Explicitly set `production` on the production Cron Job; the worker refuses to start with a missing or unknown stage. |
| `NOTIFICATION_WORKER_NON_DELIVERY` | Yes | No | Yes | Set `false` on the production Cron Job. The production database host and project reference are validated by the worker. |
| `GITHUB_REPOSITORY` | Optional | Yes | No | Release lookup repository; defaults to `XueShadow/Cyvora`. |
| `GITHUB_API_TOKEN` | Optional, secret | Yes | No | Optional server-only GitHub API token. |
| `NEXT_PUBLIC_PRIVACY_CONTACT_EMAIL` | Optional | Yes | No | Public privacy contact; provide only an actively monitored address. |
| `NEXT_PUBLIC_SUPPORT_EMAIL` | Optional | Yes | No | Optional public support contact. |
| `NEXT_PUBLIC_SECURITY_EMAIL` | Optional | Yes | No | Optional public security contact. |
| `CSP_ENFORCE` | Optional | Yes | No | Keep `false` until the deployed site is browser-tested. |
| `HSTS_ENABLED` | Optional | Yes | No | Enable only after custom-domain HTTPS is verified. |
| `PORT` | Render-managed | Yes | No | Render-assigned HTTP port; do not hardcode it. |

`.env.example` contains names and sample values only. SMTP configuration in
Supabase Auth is separate from the website's Nodemailer runtime: Supabase does
not automatically pass its Auth SMTP settings to Render or this application.
If you intend to use the same custom provider, copy the host, port, TLS mode,
username, password, and authorized sender into Render's **Web Service and
Cron Job** environment settings. Store the password as a secret. The Render
preflight validates formats; it does not prove connectivity, provider
acceptance, or inbox delivery. If Supabase uses its managed/default mailer
rather than a custom SMTP provider, configure a separate SMTP provider for
this website.

## Supabase database

For production only, use the existing Cyvora Supabase project. Staging must use
a separate Supabase project or isolated branch with distinct staging
credentials; the production project inspected in the 2026-12-06 audit exposed
only its `main` branch. Do not point staging at production. Configure separate
server-side connection strings for the application and worker. Do not use
`postgres`, `supabase_admin`, or `service_role`.

`DATABASE_URL` must use `cyvora_app_login`, which executes the two persistence
functions and notification status update only. `DATABASE_WORKER_URL` must use
the distinct `cyvora_worker_login`, which claims/updates notifications,
records heartbeats, and reads worker-health telemetry but cannot persist
submissions. Neither identity can directly access private tables. TLS
certificate verification is enabled in both pools.

Use the exact usernames `cyvora_app_login` and `cyvora_worker_login` with a
direct Supabase connection, or append `.<project-ref>` to each username when
using the Supabase session pooler. Use the host, port, and database from the
Supabase connection details and URL-encode the existing password. Keep the URLs
separate. Set `DATABASE_SSL=true` and `DATABASE_WORKER_SSL=true`; both pools
verify certificates with `rejectUnauthorized: true`. `sslmode=require` and
`sslmode=verify-full` are accepted in a supplied URI but removed before pool
creation so URI options cannot replace the verified TLS settings. Insecure or
unsupported TLS URI options are rejected.

Upload the Supabase root CA PEM as a Render **Secret File** to both the Web
Service and Cron Job. The Blueprint expects the runtime path
`/etc/secrets/prod-ca-2021.crt` through `DATABASE_SSL_CA_CERT_PATH`; upload the
file separately to each service unless both inherit it from an explicitly
shared configuration supported by Render. Keep the certificate out of Git and
do not use a developer Downloads path in the Blueprint. The runtime validates
the certificate before opening either pool and fails closed if it is missing
or invalid.

The read-only production ledger has 41 rows; the parent repository has 45
canonical migration files and this website repository has six website
migrations. Five canonical migrations are absent by name from the remote
ledger, the worker-observability name is duplicated, and several website
version/name values differ. Ledger names do not prove statement equivalence or
schema presence. The role-reconciliation entry is recorded remotely under
version `20261204091134`; do not reapply or repair it to align filenames.
`db push` from this subrepository is blocked by remote versions missing from
the local directory. CI only replays local migrations against disposable
PostgreSQL. Do not run production `db push`, `--include-all`, or
`migration repair`; preserve the remote schema and ledger pending a complete
review and isolated staging rehearsal.

The current public readiness endpoint reports both database connections
unavailable. The Supabase query tool saw no active sessions for either login
role, so authentication and certificate-verified sessions from the actual
website/worker identities are unverified. See
[DATABASE_MIGRATIONS.md](./DATABASE_MIGRATIONS.md) for the read-only details.

See [DATABASE_MIGRATIONS.md](./DATABASE_MIGRATIONS.md) for the read-only
ledger reconciliation, verification queries, expected
role/function/table-permission results, and non-destructive guardrails.

## SMTP provider and recipients

The production Blueprint uses Resend with `smtp.resend.com`, port `465`,
implicit TLS, and username `resend`. Production SMTP credentials and recipients
must remain in Render's secret configuration and must never be copied to
staging.

The staging Web Blueprint contains no SMTP variables. The application and
notification worker reject email in staging through centralized deployment
policy, even if residual SMTP variables or a staging delivery override are
present. The staging Cron is non-delivery-only and receives no SMTP variables.

Security notification messages contain only the report reference and a generic
instruction to review the restricted database record; the report description
is not put in ordinary email.

## Upstash and trusted proxy

Create/configure Upstash outside this repository and set its HTTPS REST URL and
token on the Web Service. A failed Redis check or rate-limit request fails
closed.

Render's published Web Service documentation confirms that the load balancer
terminates HTTPS and forwards HTTP to the service, but the available evidence
does not establish the exact `X-Forwarded-For` chain seen by this application.
The code uses only `X-Forwarded-For`, requires an explicit hop count, and
rejects malformed or absent chains. It does not fall back to `X-Real-IP`.
Keep `TRUSTED_PROXY=false` until the actual staging chain is established; while
false, feedback submission rate limiting is intentionally unavailable. Do not
guess a hop count or log raw client IP headers to validate it.

## Notification Cron Job

The separate Cron Job in `render.yaml` runs
`node scripts/retry-notifications.mjs` every five minutes (UTC), with a bounded
batch of 25. It must receive `DATABASE_WORKER_URL`, worker TLS, SMTP sender
configuration, and both notification recipients. It never falls back to
`DATABASE_URL`.

Use `GET /api/health` for read-only connectivity, session identity, TLS,
permission, and heartbeat verification. That endpoint does not claim
notifications, send email, or update heartbeat state. The health function returns only recently completed runs. The latest
read-only audit found no row in `website_worker_heartbeat` and zero records
from the 30-minute health query. This proves no worker heartbeat has been
persisted in the inspected database; it cannot distinguish an absent Cron
from a job that failed before its first heartbeat without Render execution
logs.

Create and verify the isolated staging Cron before setting
`NOTIFICATION_WORKER_SCHEDULER=true` on the staging Web Service. Run it only in
guarded non-delivery mode after cost approval; this run must not claim or
process notifications or send email. Inspect its outcome and heartbeat, then
enable the assertion. The flag only records operator configuration; health still
reports `schedulerExecution: not_independently_verified`. A heartbeat proves
that a worker run completed, not that mail reached an inbox.

Alert on non-zero Cron executions, stale/missing heartbeats, failed
notifications, and terminal notification failures. Never include report
descriptions, connection strings, or SMTP credentials in alerts.

## Staging procedure

The operator-only staging setup instructions and staging Blueprint are in
[`STAGING_SETUP_GUIDE.md`](./STAGING_SETUP_GUIDE.md) and
[`render.staging.yaml`](../render.staging.yaml). The Cron Job uses the
`starter` plan and may incur charges; do not import or provision it without
separate cost approval. The existence of isolated staging database, Redis,
and SMTP resources was not verified in the current audit.

1. Use a staging origin and synthetic-only data.
2. Configure Supabase app/worker logins without changing migration history.
3. Do not configure staging SMTP credentials or recipients. The staging Web
   Blueprint has no SMTP entries, and code blocks all staging email transport.
4. Configure Upstash and verify rate limiting under concurrent test requests.
5. Keep proxy trust disabled until the real Render forwarding chain is
   verified; then configure the correct explicit hop count.
6. Verify `/api/health/live` remains 200 when dependencies are unavailable and
   `/api/health` returns 503 for missing, stale, or failed dependencies.
7. Do not submit feedback or security forms until staging database and
   delivery isolation are externally verified. Verify the endpoints fail closed
   and cannot send mail; test persistence only through an approved isolated
   mechanism.
8. Test desktop and mobile layouts and confirm logs contain no secrets.
9. Complete the remaining items in [STAGING_CHECKLIST.md](./STAGING_CHECKLIST.md).

## Rollback and production approval

For staging, redeploy the previous known-good commit if the app fails. Do not
roll back by deleting submissions or editing migration history. Production
deployment requires explicit operator approval after successful staging,
qualified legal review, domain/HTTPS verification, and recovery/rollback
testing. This repository change does not deploy any service.
