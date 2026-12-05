# Render Deployment Guide

## Current verification state

| Area | State |
|---|---|
| Repository implementation | The production Blueprint is `render.yaml`; staging-only definitions are prepared separately in `render.staging.yaml`. Neither staging service has been created. |
| Render Blueprint import | An earlier import attempt stopped at Render's payment-information gate. No deployment was performed during this reconciliation. |
| Supabase | Read-only ledger check returned 41 rows versus six local website migrations. Only version `20261203183328` matches exactly; 40 remote versions are absent from this repository's migration filenames, including the duplicate observability row and the role migration recorded as `20261204091134`. Six-role flags, four memberships, function boundaries, and zero direct private-table grants were verified remotely. No migration history was changed. |
| Live Render health | Latest read-only GET: `/api/health` returned 503 (`unavailable`). It reported worker credentials `configured`, TLS setting `enabled`, database connection `unavailable`, permissions `not_checked`, scheduler `unconfigured`, and heartbeat `unavailable`. This does not reveal the live Cron configuration or prove a scheduled run. |
| Live feedback form | Read-only `GET /feedback` loads and explicitly warns that email delivery, database storage, or durable rate limiting is not configured. No submission was sent. |
| Local database authentication | PASS from the local website process: application and worker authenticated as separate expected login roles over verified TLS. This is not evidence that the Render environment can connect. |
| Render database authentication | Not verified: the public readiness endpoint reports the worker database connection unavailable. No live Render secret values were accessed. |
| Resend / Upstash | Render health reports SMTP settings configured but does not test authentication or delivery. Redis health is unavailable; live Upstash connectivity is not verified. No explicitly approved test recipient was supplied, so no email was sent. |
| Staging / deployment | No staging deployment or production deployment was performed. The live Render service is reachable but not ready. |

The staging Blueprint is for review only. Its Web Service is `free`, but its
Cron Job is explicitly `starter` and may incur charges. Do not import or
provision either service under the current `$0/month` additional-spend limit.
No isolated staging Supabase database or Upstash database is available, so
staging must not point at production dependencies.

## 2026-12-04 live remediation baseline

The live service remains reachable at
`https://cyvora-legal-information.onrender.com`. Read-only checks returned
HTTP 200 for `/api/health/live` and HTTP 503 for `/api/health`.

Latest read-only checks remain HTTP 200 for liveness, HTTP 503 for readiness,
and HTTP 200 for `/feedback` and `/support`. Readiness currently reports both
database configurations `invalid` and their TLS flags `enabled`; neither
connection was checked. Redis is unavailable, SMTP is configured only, the
scheduler is unconfigured, and the heartbeat is unavailable. These production
observations do not verify staging readiness.

The source and Blueprint agree on `DATABASE_URL`, `DATABASE_WORKER_URL`,
`DATABASE_SSL`, `DATABASE_WORKER_SSL`, `UPSTASH_REDIS_REST_URL`,
`UPSTASH_REDIS_REST_TOKEN`, the `SMTP_*` and recipient variables, and
`NOTIFICATION_WORKER_*` variables.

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
7. Select Singapore in the Render dashboard if it is available for the chosen
   service plan. The Blueprint does not pin a region; compare staging latency
   to Supabase before selecting a production region.

The Web Service is configured for Render's free plan to avoid an implicit
paid web tier for staging. Render documents Cron Jobs as billed by active
runtime with a minimum monthly charge per Cron service. Review the current
price and approve that charge before importing/provisioning the Cron Job; no
service has been created here.

The Blueprint fix was pushed in commit `b2160e1dceb71534543f22c4abbef1d91b3b7bef`.
An account-side import attempt detected the root `render.yaml`, but Render
stopped at its payment-information gate before the configuration review could
be completed. No payment method was added, no Blueprint instance was created,
and no environment variables were saved. Complete validation and deployment
remain blocked until the account owner adds payment information and supplies
the missing provider/database values.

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

Use the existing project `srpbpmbnfqkpaqijycqw`; do not create or substitute a
database as part of this deployment. Configure separate server-side connection
strings for the application and worker. Do not use `postgres`,
`supabase_admin`, or `service_role`.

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

The read-only remote ledger has 41 rows; the website repository has six local
migrations, with only one exact version match. The other 34 remote application
history rows are not present in this website-only repository, and the website
rows include a duplicate observability entry plus version mismatches, including
`20261204091134` for the role migration. The inspected Supabase CLI comparison
returns a `missing-local` error for this state, and `db push` exits before
applying local SQL; it does not reapply migrations here. The CLI executable is
not installed locally, so this conclusion comes from the read-only ledger and
the inspected CLI implementation, not a local CLI run. CI only performs a
disposable local PostgreSQL replay. Do not run production `db push`,
`--include-all`, or `migration repair` from this subrepository. Preserve the
remote schema and migration ledger; a future CLI workflow needs complete
history alignment and a staging rehearsal.

The forward role migration is already applied remotely. Do not reapply it to
resolve filename/version differences. The live service still lacks both
database URL values, so authentication as the dedicated identities has not
been verified.

See [DATABASE_MIGRATIONS.md](./DATABASE_MIGRATIONS.md) for the read-only
ledger reconciliation, verification queries, expected
role/function/table-permission results, and non-destructive guardrails.

## SMTP provider and recipients

1. The existing Supabase SMTP provider is Resend. The non-secret host, port,
   TLS mode, and username are preconfigured in the Blueprint as
   `smtp.resend.com`, `465`, `true`, and `resend`. These settings are not
   fetched automatically by the website.
2. The Blueprint applies those connection values to both the Render Web Service
   and Cron Job. `SMTP_SECURE=true` uses implicit TLS.
3. Generate an SMTP credential with the provider and store it as
   `SMTP_PASSWORD` only in Render's secret environment configuration; the
   existing Supabase password cannot be retrieved from its hidden field.
4. Set `FEEDBACK_FROM_EMAIL` to a sender address authorized by Resend.
5. Set feedback and security recipients to their respective monitored inboxes;
   Gmail is supported as a recipient.
6. Use synthetic staging submissions and verify SMTP acceptance separately
   from inbox delivery.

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
notifications, send email, or update heartbeat state. The health function
currently returns only recently completed runs; an empty result cannot
distinguish never-started, running, and older/stale workers. Improving that
distinction requires a reviewed database-function change and is not included
here because no production grants or migration history may be changed.

Create the Cron Job before setting
`NOTIFICATION_WORKER_SCHEDULER=true` on the Web Service. Manually run it once
with synthetic staging data, inspect its outcome and heartbeat, then enable
the assertion. The flag only records operator configuration; health still
reports `schedulerExecution: not_independently_verified`. A heartbeat proves
that a worker run completed, not that mail reached an inbox.

Alert on non-zero Cron executions, stale/missing heartbeats, failed
notifications, and terminal notification failures. Never include report
descriptions, connection strings, or SMTP credentials in alerts.

## Staging procedure

The operator-only staging setup instructions and exact staged Blueprint are in
[`STAGING_SETUP_GUIDE.md`](./STAGING_SETUP_GUIDE.md) and
[`render.staging.yaml`](../render.staging.yaml). Under the current zero-cost
constraint, do not create or import those services: the Cron Job is a paid
plan, and no isolated staging database or Redis database exists.

1. Use a staging origin and synthetic-only data.
2. Configure Supabase app/worker logins without changing migration history.
3. Confirm the preconfigured Resend host, port, TLS mode, and username on both
   Render services; add the SMTP secret, authorized sender, and controlled
   recipients, then authorize any outbound test email.
4. Configure Upstash and verify rate limiting under concurrent test requests.
5. Keep proxy trust disabled until the real Render forwarding chain is
   verified; then configure the correct explicit hop count.
6. Verify `/api/health/live` remains 200 when dependencies are unavailable and
   `/api/health` returns 503 for missing, stale, or failed dependencies.
7. Verify homepage, legal drafts, download links, feedback and security report
   persistence, idempotency, privacy, email acceptance, retries, terminal
   failure handling, and worker heartbeat.
8. Test desktop and mobile layouts and confirm logs contain no secrets.
9. Complete the remaining items in [STAGING_CHECKLIST.md](./STAGING_CHECKLIST.md).

## Rollback and production approval

For staging, redeploy the previous known-good commit if the app fails. Do not
roll back by deleting submissions or editing migration history. Production
deployment requires explicit operator approval after successful staging,
qualified legal review, domain/HTTPS verification, and recovery/rollback
testing. This repository change does not deploy any service.
