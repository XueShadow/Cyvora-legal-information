# Staging Checklist

Use synthetic data only. Do not send customer-facing or real vulnerability
reports as tests.

## Render and configuration

- [ ] Import `render.yaml` from the `main` branch.
- [ ] Create one Node Web Service and one separate notification Cron Job.
- [ ] Confirm Node 22, `npm ci && npm run build`, and `npm start`.
- [ ] Confirm Render uses `/api/health/live` as its service health check.
- [ ] Configure the Web Service and Cron Job variables from
      [ENVIRONMENT_VARIABLES.md](./ENVIRONMENT_VARIABLES.md); keep secrets in
      Render secret storage.
- [ ] Run `npm run check:deployment` and record that it validates formats only.
- [ ] Before any production migration CLI use, compare the local migration
      filename versions with the remote ledger. The current website-only
      repository has six migration files versus 41 remote ledger rows, with
      only one exact version match; standard `supabase db push` fails on
      remote versions missing locally before applying SQL. Do not use
      `db push`, `--include-all`, or migration repair from this repository
      against production. Preserve the verified schema and ledger pending a
      complete, reviewed history mapping and staging rehearsal.
- [ ] Keep legal policies in draft until qualified review and approval.

## Database, email, and rate limiting

- [ ] Verify distinct app and worker PostgreSQL login identities and TLS.
- [ ] With each staging URL kept secret, verify `SELECT current_user` returns
      `cyvora_app_login` or `cyvora_worker_login` as appropriate and confirm
      the connection uses certificate-verified TLS.
- [ ] Confirm migration ledger/schema and privileges without modifying history.
- [ ] Persist one synthetic feedback submission and one synthetic security
      report; verify they remain private and distinct.
- [ ] Repeat each submission with the same idempotency key and verify there is
      no duplicate record.
- [ ] Verify anonymous access to private tables is denied.
- [ ] Copy the intended custom SMTP provider's host, port, TLS mode, username,
      password, and authorized sender to both Render services. Supabase Auth
      SMTP settings are not automatically available to the website.
- [ ] Send only authorized synthetic messages to a controlled recipient inbox.
- [ ] Verify SMTP server acceptance separately from inbox receipt.
- [ ] Test SMTP authentication failure, timeout, retry, and terminal failure.
- [ ] Configure Upstash, test normal and exhausted rate limits, test concurrent
      submissions, and confirm Redis failure is fail-closed.

## Proxy, worker, and health

- [ ] Verify the actual Render `X-Forwarded-For` chain through trusted provider
      documentation or controlled staging evidence. Do not log raw client IPs.
- [ ] Until verified, keep `TRUSTED_PROXY=false`; feedback submission must fail
      closed rather than trust client-controlled forwarding headers.
- [ ] After verification, configure the proven `TRUSTED_PROXY_HOPS` value and
      test spoofed, malformed, missing, and valid chains.
- [ ] Manually run the separate Cron Job with synthetic pending notifications.
- [ ] Verify worker claim/update/heartbeat privileges and app/worker separation.
- [ ] Verify security email contains no report description.
- [ ] Verify retries, SMTP failures, missing recipients, and terminal failures
      are visible without private content or secrets in logs.
- [ ] Only after creating and exercising the Cron Job set
      `NOTIFICATION_WORKER_SCHEDULER=true`.
- [ ] Confirm `/api/health/live` remains 200 with dependencies unavailable.
- [ ] Confirm `/api/health` returns 503 for missing database/Redis, missing
      SMTP configuration, worker permission failure, unconfigured scheduler,
      stale heartbeat, failed last run, or terminal notification failures.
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
