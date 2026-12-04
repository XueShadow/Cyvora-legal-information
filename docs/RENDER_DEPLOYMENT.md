# Render Deployment Guide

## Current verification state

| Area | State |
|---|---|
| Repository implementation | Render Node Web Service and separate Cron Job are defined in `render.yaml`. |
| Render Blueprint import | Attempted after the Blueprint fix was pushed. Render detected the root `render.yaml` but required payment information before continuing; no Blueprint instance or services were created, and full configuration validation remains incomplete. |
| Supabase | The last recorded remote ledger has all five website migrations; migration 5 appears twice. It was not re-queried during this audit. Login credentials are not available in the repository. |
| Supabase SMTP settings | The configured provider is Resend at `smtp.resend.com:465`, implicit TLS, username `resend`. The password is hidden in Supabase settings; the website's separate Nodemailer connection and live delivery are not verified. |
| Upstash | Rate limiting is implemented; live connectivity and staging limits are not verified. |
| Staging / production | Not deployed or verified. |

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
| `DATABASE_URL` | Yes | Yes | No | Dedicated application PostgreSQL login. |
| `DATABASE_SSL` | Yes | Yes (`true`) | No | Require certificate-verified PostgreSQL TLS. |
| `DATABASE_WORKER_URL` | Yes | Yes | Yes | Separate, non-privileged notification-worker login. |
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
| `TRUSTED_PROXY` | Yes | Yes | No | Boolean. Keep `false` until Render's forwarding behavior is verified. |
| `TRUSTED_PROXY_HOPS` | Conditional | Yes | No | Required when proxy trust is enabled; set only from verified forwarding-chain evidence. |
| `NOTIFICATION_WORKER_SCHEDULER` | Yes | Yes | No | Operator assertion. Set `true` only after the actual Cron Job is created and exercised. |
| `NOTIFICATION_WORKER_HEARTBEAT_MAX_AGE_MINUTES` | Yes | Yes | No | Maximum age for a successful worker heartbeat; use 30 unless operations require another value. |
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

The app login must execute the two persistence functions and notification
status update, but must not claim jobs or directly access private tables. The
worker login must claim/update jobs and record heartbeats, but must not persist
submissions or directly access private tables. TLS certificate verification is
enabled in both pools.

The last recorded remote ledger lists versions `20261203183328`,
`20261203185623`, `20261203192053`, `20261203195504`, `20261203201528`, and
`20261203202105`. The last two both name
`202612040005_worker_observability`. No current remote query was available in
this audit; do not repair, remove, or rerun either entry without a current
schema/ledger comparison, backup confirmation, dry run, and explicit approval.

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
