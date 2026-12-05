# Staging Checklist

Use synthetic data only. Do not send customer-facing or real vulnerability
reports as tests.

## Render and configuration

- [ ] Confirm the staging Blueprint contains no SMTP variables and
      `NOTIFICATION_WORKER_ALLOW_STAGING_DELIVERY=false`.
- [ ] After external staging prerequisites are approved, import
      `render.staging.yaml` from `work/website-readiness-staging` as a separate
      staging Blueprint.
- [ ] Confirm `render.yaml` remains on `main` for production; do not create or
      change production services as part of staging setup.
- [ ] Create only the staging Node Web Service and separate non-delivery Cron
      Job after cost approval.
- [ ] Confirm Node 22, `npm ci && npm run build`, and `npm start`.
- [ ] Confirm Render uses `/api/health/live` as its service health check.
- [ ] Configure the Web Service and Cron Job variables from
      [ENVIRONMENT_VARIABLES.md](./ENVIRONMENT_VARIABLES.md); keep secrets in
      Render secret storage.
- [ ] Run `npm run check:deployment` and record that it validates formats only.
- [ ] Keep production and staging database projects and credentials separate.
- [ ] Before any migration CLI use, review the current ledger reconciliation:
      the parent repository has 45 canonical migration files, this website
      repository has six website migrations, and the production ledger has 41
      rows. Five canonical migrations are absent by name from the remote
      ledger, the worker-observability entry is duplicated, and several
      website version/name values differ. Do not use `db push`,
      `--include-all`, or migration repair; no schema conclusion follows from
      ledger names alone.
- [ ] Keep legal policies in draft until qualified review and approval.

## Database, email, and rate limiting

- [ ] Verify distinct app and worker PostgreSQL login identities and TLS.
- [ ] With each staging URL kept secret, verify `SELECT current_user` returns
      `cyvora_app_login` or `cyvora_worker_login` as appropriate and confirm
      the connection uses certificate-verified TLS.
- [ ] Confirm migration ledger/schema and privileges without modifying history.
- [ ] Verify anonymous access to private tables is denied.
- [ ] Do not configure staging SMTP credentials or recipients. Do not submit
      feedback/security forms or send email. The current source blocks staging
      mail transport even if SMTP values are present.
- [ ] After the current source is deployed to an approved isolated staging
      service, verify the feedback/security endpoints cannot create a mail
      transport without SMTP. Test persistence only through a separately
      approved isolated mechanism.
- [ ] Configure Upstash, test normal and exhausted rate limits, test concurrent
      submissions, and confirm Redis failure is fail-closed.

## Proxy, worker, and health

- [ ] Verify the actual Render `X-Forwarded-For` chain through trusted provider
      documentation or controlled staging evidence. Do not log raw client IPs.
- [ ] Until verified, keep `TRUSTED_PROXY=false`; feedback submission must fail
      closed rather than trust client-controlled forwarding headers.
- [ ] After verification, configure the proven `TRUSTED_PROXY_HOPS` value and
      test spoofed, malformed, missing, and valid chains.
- [ ] Run only the isolated staging Cron in non-delivery mode after explicit
      cost approval. Confirm it does not claim or process notification jobs
      and does not send email; never run it against production.
- [ ] Verify worker claim/update/heartbeat privileges and app/worker separation.
- [ ] Confirm the staging Cron has no SMTP variables and remains
      non-delivery-only; it must not claim notification jobs.
- [ ] Only after creating and exercising the Cron Job set
      `NOTIFICATION_WORKER_SCHEDULER=true`.
- [ ] Confirm `/api/health/live` remains 200 with dependencies unavailable.
- [ ] Confirm `/api/health` returns 503 for missing database/Redis, worker
      permission failure, unconfigured scheduler, stale heartbeat, failed last
      run, or terminal notification failures. Missing staging SMTP may also
      keep readiness at 503 until the staging-specific no-delivery readiness
      contract is implemented; do not add SMTP credentials or weaken readiness
      to force HTTP 200.
- [ ] Confirm readiness is 200 only after every required check is ready.

## Website and release

- [ ] Verify HTTPS, canonical origin, homepage, legal draft labels, and download
      links.
- [ ] Test mobile and desktop layouts.
- [ ] Inspect Render logs for secret leakage.
- [ ] Verify rollback to the previous known-good commit.
- [ ] Record all evidence, including service URLs and actual Cron run results.
- [ ] Do not claim staging verification until every applicable item above has
      been executed successfully.
