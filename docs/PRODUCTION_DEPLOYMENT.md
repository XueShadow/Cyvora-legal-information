# Production Deployment

Status: **Not deployed; production approval and external verification remain
required.**

## Render configuration

The repository includes a Node Web Service and a separate notification Cron
Job in [render.yaml](../render.yaml). The Web Service uses Node 22,
`npm ci && npm run build`, and `npm start`. Render's health check must use
`/api/health/live`. The readiness report is `/api/health`; it returns 503 when
any required database, Redis, SMTP configuration, worker authorization,
scheduler assertion, heartbeat, or terminal-failure condition is not ready.

The Blueprint has not been imported or validated in a Render account. The
exact region is not pinned; choose Singapore in the dashboard if available and
measure staging latency to Supabase before production.

## Required operator steps

1. Connect the GitHub repository and import the Blueprint on `main`.
2. Configure separate non-privileged Supabase application and worker login
   credentials in Render secret storage. Require TLS certificate verification.
3. Confirm the current remote Supabase migration ledger/schema and role grants
   before any database operation. Do not repair or rerun the duplicate
   `202612040005_worker_observability` ledger entry without explicit approval.
4. Configure the website's SMTP variables in both Render services. If reusing
   the custom provider configured for Supabase Auth, copy its SMTP connection
   settings into Render; Supabase does not pass them to this Nodemailer app.
   Store the password as a Render secret and set monitored feedback and
   restricted security recipients.
5. Configure Upstash and verify rate limiting under staging load.
6. Deploy staging with `TRUSTED_PROXY=false` if the forwarding chain is not
   verified; feedback submissions will fail closed. Only set it true and
   configure `TRUSTED_PROXY_HOPS` after verifying the real Render header chain.
7. Create and run the actual Cron Job with synthetic data. Only then set
   `NOTIFICATION_WORKER_SCHEDULER=true`. This flag is an operator assertion,
   not independent proof the scheduler is running.
8. Complete [STAGING_CHECKLIST.md](./STAGING_CHECKLIST.md), legal review,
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
