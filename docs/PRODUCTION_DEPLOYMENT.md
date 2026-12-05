# Production Deployment

Status: **Not production-ready.** The public Render endpoint responds, but the
Render dashboard, deployed commit, services, and production environment
variables were not available for verification in the 2026-12-06 audit. No
deployment or production configuration change was made during that audit.

## Render configuration

The repository includes a Node Web Service and a separate notification Cron
Job in [render.yaml](../render.yaml). The Web Service uses Node 22,
`npm ci && npm run build`, and `npm start`. Render's health check must use
`/api/health/live`. The readiness report is `/api/health`; it returns 503 when
any required database, Redis, SMTP configuration, worker authorization,
scheduler assertion, heartbeat, or terminal-failure condition is not ready.

The Blueprint source targets `main`. Render-side import and service settings
remain unverified. The exact region is not pinned; choose Singapore in the
dashboard if available and measure staging latency to its isolated database
before production.

## Required operator steps

1. Do not import [render.staging.yaml](../render.staging.yaml) until its Web
   service no longer enables SMTP and the deployment/readiness checks support
   staging no-delivery. After that correction is approved, import it from
   `work/website-readiness-staging` as a separate staging Blueprint. Keep the
   production [render.yaml](../render.yaml) on `main`.
2. Verify an isolated staging Supabase project and Upstash database before
   configuring staging services. Do not configure staging SMTP credentials,
   sender, or recipients.
3. Configure separate non-privileged Supabase application and worker login
   credentials in Render secret storage. Require TLS certificate verification.
4. Do not run `supabase db push`, migration repair, or production SQL from this
   website-only repository; the remote ledger has known discrepancies
   documented in [DATABASE_MIGRATIONS.md](./DATABASE_MIGRATIONS.md).
5. Do not configure SMTP values or recipients in staging. The staging Web
   Blueprint has no SMTP entries and code blocks email transport in staging.
6. Configure staging Upstash and verify rate limiting under staging load.
7. Deploy staging with `TRUSTED_PROXY=false` if the forwarding chain is not
   verified; feedback submissions will fail closed. Only set it true and
   configure `TRUSTED_PROXY_HOPS` after verifying the real Render header chain.
8. Create and run the actual staging Cron Job in non-delivery mode only after
   explicit cost approval. Only then set
   `NOTIFICATION_WORKER_SCHEDULER=true`. This flag is an operator assertion,
   not independent proof the scheduler is running.
9. Complete [STAGING_CHECKLIST.md](./STAGING_CHECKLIST.md), legal review,
   HTTPS/domain checks, rollback verification, and explicit production approval.

The deployment preflight checks environment-variable shape and required
settings; it cannot verify external connectivity, inbox delivery, cron
execution, trusted proxy behavior, or migration state.

## Rollback

Use Render's rollback/redeploy to restore the previous known-good application
commit. Do not delete submissions, alter production migration history, rotate
credentials, or change DNS as part of an unapproved rollback. Disable CSP/HSTS
through environment settings only if the corresponding reviewed deployment
check requires it.
