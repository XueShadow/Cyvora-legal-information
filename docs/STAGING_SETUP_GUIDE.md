# Staging Setup Guide

## Status and cost boundary

Staging is **BLOCKED**. This guide and [`render.staging.yaml`](../render.staging.yaml)
prepare an operator-run setup only. Current Render service existence and
environment settings are **not verified** because dashboard access was
unavailable. The Supabase project inspected for this audit exposes only its
production `main` branch; a separate staging project was not confirmed. One
active Upstash database was visible, but its relationship to Render and
staging was not verified. No production service or database setting was
changed.

The Render staging Web Service is configured as `free`. The separate Cron Job
is explicitly `starter`; Render Cron Jobs may incur charges. Therefore this
setup cannot be provisioned under the current `$0/month` additional-spend
limit. Do not import the Blueprint or start the Cron Job without a separate
cost authorization.

The inspected Supabase project is production. Do not point staging services
at its production database. Staging remains blocked until isolated external
dependencies are verified or provisioned with approval. It is also blocked
because staging isolation and live database/Redis resources are not yet
verified. The staging Web Blueprint contains no SMTP variables and application
mail transport fails closed when staging non-delivery markers are active.

## Prepared service contract

The staging Blueprint defines:

- Web Service: `cyvora-website-staging`, Node, `free`, branch
  `work/website-readiness-staging`.
- Notification Cron Job: `cyvora-notification-worker-staging`, Node,
  `starter`, `*/5 * * * *`, command
  `node scripts/retry-notifications.mjs`.
- The Cron Job receives `DATABASE_WORKER_URL`, but never `DATABASE_URL`.
- The Cron Job defaults to guarded non-delivery verification. It requires the
  staging marker, an explicitly configured staging database hostname, and a
  project ref that match `DATABASE_WORKER_URL`; it records heartbeats without
  claiming notifications or sending email. The known production project ref is
  rejected by this mode.
- The worker fails closed when `NOTIFICATION_WORKER_STAGE` is missing or
  unknown. Production Cron configuration must explicitly use the `production`
  stage and delivery mode.
- Staging is non-delivery-only. `NOTIFICATION_WORKER_NON_DELIVERY` must be
  `true`; missing or false values, production database fingerprints, and
  production hostnames are rejected. There is no staging delivery override.
- `DATABASE_SSL` and `DATABASE_WORKER_SSL` are fixed to `true`.
- Both services require the Supabase root CA as a Secret File at
  `/etc/secrets/prod-ca-2021.crt` via `DATABASE_SSL_CA_CERT_PATH`.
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
| Web Service | `NEXT_PUBLIC_SITE_URL`, `DATABASE_URL`, `DATABASE_SSL=true`, `DATABASE_SSL_CA_CERT_PATH`, `DATABASE_WORKER_URL`, `DATABASE_WORKER_SSL=true`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, `TRUSTED_PROXY=false`, `NOTIFICATION_WORKER_SCHEDULER=false`, `NOTIFICATION_WORKER_HEARTBEAT_MAX_AGE_MINUTES=30` |
| Cron Job | `NOTIFICATION_WORKER_NON_DELIVERY=true`, `NOTIFICATION_WORKER_STAGE=staging`, `NOTIFICATION_WORKER_STAGING_DATABASE_HOST`, `NOTIFICATION_WORKER_STAGING_DATABASE_PROJECT_REF`, `DATABASE_WORKER_URL`, `DATABASE_WORKER_SSL=true`, `DATABASE_SSL_CA_CERT_PATH` |

Do not configure `SMTP_*` or feedback/security recipient variables in staging.
The staging Blueprint contains no SMTP settings, and
`npm run check:deployment` permits staging non-delivery without SMTP.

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

Run the non-delivery Cron verification only after an isolated staging
database, worker credential, verified CA file, and cost-authorized staging
Cron service exist. The current source blocks staging mail transport even if
SMTP variables are present, and the staging Blueprint contains no SMTP
variables. Do not configure staging SMTP credentials or perform email delivery
tests.

1. Import `render.staging.yaml` only after the isolated staging prerequisites
   are approved. Confirm service names, branch, Cron plan, command, schedule,
   `DEPLOYMENT_ENV=staging`, and non-delivery markers before creating anything.
2. Upload the CA certificate as a Secret File to both staging services at the
   configured path. Set staging-only secrets in the staging services. Never copy production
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
6. Do not configure SMTP, submit feedback/security forms, or send email in
   staging. The centralized policy blocks staging email in the current source.
7. After the source is deployed to an approved isolated staging service, verify
   the feedback/security endpoints remain unable to create a mail transport
   without SMTP. Test persistence only through a separately approved isolated
   mechanism. Never create test records in production.
8. Allow one scheduled staging Cron execution in guarded non-delivery mode.
    Verify startup and completion heartbeats, a clean exit, and the health
    response's `lastExecution: non_delivery`. This mode never claims queue
    records, changes notification status, or sends email. It is not evidence
    that delivery or retry behavior works.
9. Do not switch the staging Cron into delivery mode. This worker intentionally
   has no staging delivery path; validate delivery only through a separately
   reviewed and approved isolated test mechanism.
10. Confirm the actual Cron schedule in Render and at least one scheduled
   execution. Only then change Web Service `NOTIFICATION_WORKER_SCHEDULER` to
   `true`.
11. Staging intentionally omits SMTP. `/api/health` will remain 503 until all
staging-specific readiness requirements are independently verified; do not
configure SMTP or weaken readiness to obtain HTTP 200.
12. Record sanitized evidence, test counts, service/deployment identifiers,
    and timestamps in [`STAGING_VERIFICATION_REPORT.md`](./STAGING_VERIFICATION_REPORT.md).

Do not declare staging ready unless every external dependency and workflow
above has been exercised in the isolated staging environment.
