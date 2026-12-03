# Render Deployment

## Prerequisites

- This repository uses Node.js 22 (`.nvmrc` and `package.json`).
- Use the Docker image only for optional containerized deployment.
- The default Render blueprint uses the Node runtime, not a static site.
- The Supabase project reference is `srpbpmbnfqkpaqijycqw`.
- The notification worker is a separate Render Cron Job.

## Web Service

Use these settings:

| Setting | Value |
|---|---|
| Repository | `XueShadow/Cyvora-legal-information` |
| Branch | `main` |
| Root directory | repository root |
| Runtime | Node |
| Node version | 22 |
| Build command | `npm ci && npm run build` |
| Start command | `npm start` |
| Health check | `/api/health` |
| Pre-deploy check | `npm run check:deployment` |

The application binds through Next.js and respects Render's `PORT`.
Prefer the Singapore region where available, but measure actual database
latency to Supabase from the selected region rather than assuming locality.

## Secrets

Configure all server-only values in Render; never set credentials in
`NEXT_PUBLIC_` variables or source control.

| Variable | Required | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | Yes | Canonical staging/production HTTPS origin |
| `DATABASE_URL` | Yes | Application login connection; dedicated non-superuser role |
| `DATABASE_SSL` | Yes | Set `true` |
| `DATABASE_WORKER_URL` | Yes | Separate notification-worker login connection |
| `DATABASE_WORKER_SSL` | Yes | Set `true` |
| `SMTP_HOST` | Yes | `smtp.resend.com` |
| `SMTP_PORT` | Yes | `465` |
| `SMTP_SECURE` | Yes | `true` |
| `SMTP_USER` | Yes | `resend` |
| `SMTP_PASSWORD` | Yes | Resend API key |
| `FEEDBACK_FROM_EMAIL` | Yes | Sender on a verified Resend domain |
| `FEEDBACK_TO_EMAIL` | Yes | Gmail or other monitored feedback inbox |
| `SECURITY_REPORT_TO_EMAIL` | Yes | Restricted security inbox |
| `UPSTASH_REDIS_REST_URL` | Yes | Upstash REST endpoint |
| `UPSTASH_REDIS_REST_TOKEN` | Yes | Upstash server token |
| `TRUSTED_PROXY` | Yes | Set `true` after Render forwarding behavior is verified |
| `TRUSTED_PROXY_HOPS` | Yes | Usually `1`; verify, do not guess |
| `NOTIFICATION_WORKER_SCHEDULER` | Yes | Set `true` only after Cron is verified |
| `NOTIFICATION_WORKER_HEARTBEAT_MAX_AGE_MINUTES` | Yes | Default `30` |
| `GITHUB_REPOSITORY` | Optional | Defaults to `XueShadow/Cyvora` |
| `GITHUB_API_TOKEN` | Optional | Read-only API token |
| `NEXT_PUBLIC_SUPPORT_EMAIL` | Optional | Public support contact |
| `NEXT_PUBLIC_PRIVACY_CONTACT_EMAIL` | Optional | Public privacy contact |
| `NEXT_PUBLIC_SECURITY_EMAIL` | Optional | Public security contact |
| `CSP_ENFORCE` | Optional | Keep `false` until CSP compatibility is approved |
| `HSTS_ENABLED` | Optional | Enable only after HTTPS/domain verification |

The Gmail recipient is independent of the Resend sender identity. Verify the
sender domain in Resend before enabling production feedback.

## Supabase

Do not use `postgres`, `supabase_admin`, or `service_role` for normal web or
worker connections.

The application login inherits `cyvora_website_app_login` and has only
feedback/security persistence plus notification status permissions. The worker
login inherits `cyvora_website_worker_login` and can claim/update notifications
only.

The remote migration ledger currently records migration versions:

- `20261203183328`
- `20261203185623`
- `20261203192053`
- `20261203195504`
- `20261203201528`
- `20261203202105`

Migration name `202612040005_worker_observability` appears twice in the
recorded ledger under two versions. Do not rerun or repair history solely to
remove the duplicate entry; verify the schema and preserve existing data.

## Cron Job

Create `cyvora-notification-retries` as a separate Node Cron Job:

| Setting | Value |
|---|---|
| Repository | `XueShadow/Cyvora-legal-information` |
| Branch | `main` |
| Runtime | Node |
| Build command | `npm ci` |
| Command | `node scripts/retry-notifications.mjs` |
| Schedule | `*/5 * * * *` |
| Time zone | UTC |

Configure the dedicated `DATABASE_WORKER_URL`, TLS, SMTP, sender, feedback
recipient, security recipient, and no application `DATABASE_URL` fallback.

Inspect Cron logs for missing recipient, SMTP failure, privilege failure, and
terminal-failure outcomes. The script records a success heartbeat only after
its run completes.

## Health, deployment, and rollback

`/api/health` checks database, Redis, SMTP configuration, worker database
permissions, scheduler configuration, heartbeat freshness, and terminal failures.
It does not expose credentials or internal errors.

Before deployment:

1. Run `npm run check:deployment`.
2. Verify HTTPS and canonical origin.
3. Verify trusted proxy hops.
4. Verify Upstash rate limits.
5. Verify Resend sender domain and Gmail recipient.
6. Submit synthetic staging feedback/security reports.
7. Run the Cron Job manually once and inspect logs/heartbeat.
8. Do not enable HSTS preload/includeSubDomains until domain ownership is verified.

Rollback by redeploying the previous known-good commit and restoring the
previous environment values. Do not revert database history or delete data.
