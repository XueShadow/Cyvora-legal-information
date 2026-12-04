# Staging Setup Guide

## Status and cost boundary

Staging is **BLOCKED**. This guide and [`render.staging.yaml`](../render.staging.yaml)
prepare an operator-run setup only; no service, database branch/project, or
Redis database has been created. No production service or database setting has
been changed.

The Render staging Web Service is configured as `free`. The separate Cron Job
is explicitly `starter`; Render Cron Jobs may incur charges. Therefore this
setup cannot be provisioned under the current `$0/month` additional-spend
limit. Do not import the Blueprint or start the Cron Job without a separate
cost authorization.

The existing Supabase project is production. Do not point staging services at
its production database. No isolated staging database or Upstash database is
available under the current no-creation constraint. Staging remains blocked
until isolated external dependencies are already available or the constraints
are explicitly changed.

## Prepared service contract

The staging Blueprint defines:

- Web Service: `cyvora-website-staging`, Node, `free`, branch `main`.
- Notification Cron Job: `cyvora-notification-worker-staging`, Node,
  `starter`, `*/5 * * * *`, command
  `node scripts/retry-notifications.mjs`.
- The Cron Job receives `DATABASE_WORKER_URL`, but never `DATABASE_URL`.
- `DATABASE_SSL` and `DATABASE_WORKER_SSL` are fixed to `true`.
- `NOTIFICATION_WORKER_SCHEDULER` starts `false`; leave it false until the
  Cron service has been independently exercised and a successful worker
  heartbeat is observed.
- `TRUSTED_PROXY` starts `false`. Feedback and security submissions fail closed
  until the forwarding chain and hop count are verified.

`sync: false` values are intentionally blank and must be supplied through the
provider's secret/environment-variable UI. Do not put credentials in this
repository or chat. Do not use any production database URL, password, sender,
or recipient for staging.

## Required staging-only environment

Configure these only in an already-approved isolated staging environment:

| Service | Variables |
|---|---|
| Web Service | `NEXT_PUBLIC_SITE_URL`, `DATABASE_URL`, `DATABASE_SSL=true`, `DATABASE_WORKER_URL`, `DATABASE_WORKER_SSL=true`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, all `SMTP_*`, `FEEDBACK_FROM_EMAIL`, `FEEDBACK_TO_EMAIL`, `SECURITY_REPORT_TO_EMAIL`, `TRUSTED_PROXY=false`, `NOTIFICATION_WORKER_SCHEDULER=false`, `NOTIFICATION_WORKER_HEARTBEAT_MAX_AGE_MINUTES=30` |
| Cron Job | `DATABASE_WORKER_URL`, `DATABASE_WORKER_SSL=true`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `FEEDBACK_FROM_EMAIL`, `FEEDBACK_TO_EMAIL`, `SECURITY_REPORT_TO_EMAIL` |

Database URLs must authenticate as the distinct `cyvora_app_login` and
`cyvora_worker_login` roles, respectively, against an isolated staging
database, and must use certificate-verified TLS. Do not use `postgres`,
`service_role`, a shared identity, or a production database. See
[`ENVIRONMENT_VARIABLES.md`](./ENVIRONMENT_VARIABLES.md) for accepted formats.

The current application has no CAPTCHA integration or CAPTCHA environment
variables. Abuse protection consists of an Upstash-backed, per-channel
sliding-window limiter (five submissions per hour) and trusted-proxy client
address validation. Do not represent CAPTCHA as configured or verified.

## Verification sequence

Do these steps only after an isolated staging database, Redis, SMTP test
recipient, and cost-authorized staging services exist:

1. Import `render.staging.yaml` as a separate Blueprint; confirm service names,
   branch, Cron plan, command, and schedule before creating anything.
2. Set staging-only secrets in the staging services. Never copy production
   connection strings or SMTP/Redis secrets.
3. Run `npm run check:deployment` in the Web Service build. It validates
   variable shape only, not connectivity.
4. Verify each database connection independently without printing a URL:
   query `SELECT current_user`, confirm the expected login, and confirm
   certificate-verified TLS. Confirm the application and worker identities
   remain distinct and least-privileged.
5. Verify Upstash with the live readiness check and a real rate-limited staging
   request. Establish the Render `X-Forwarded-For` chain and set
   `TRUSTED_PROXY=true` plus an evidence-based `TRUSTED_PROXY_HOPS` only after
   that check.
6. Verify SMTP authentication, then send one controlled message to the
   explicitly approved staging recipient. Confirm provider acceptance and
   inbox delivery separately.
7. Submit synthetic feedback and security reports to staging only. Verify
   private persistence, duplicate/idempotency behavior, rate limiting, email
   routing, retry behavior, terminal failure behavior, and safe logs. Never
   create test records in production.
8. Run the separate Cron Job once with a synthetic pending notification. Verify
   claim, attempt count, final status, and a fresh heartbeat. Exercise retry
   and duplicate behavior before relying on the schedule.
9. Confirm the actual Cron schedule in Render and at least one scheduled
   execution. Only then change Web Service `NOTIFICATION_WORKER_SCHEDULER` to
   `true`.
10. Require `/api/health/live` HTTP 200 and `/api/health` HTTP 200. The
    readiness report must show verified database TLS and permissions, Redis,
    feedback rate-limit configuration, SMTP configuration, worker scheduler
    assertion, successful heartbeat, and zero terminal failures.
11. Record sanitized evidence, test counts, service/deployment identifiers,
    and timestamps in [`STAGING_VERIFICATION_REPORT.md`](./STAGING_VERIFICATION_REPORT.md).

Do not declare staging ready unless every external dependency and workflow
above has been exercised in the isolated staging environment.
