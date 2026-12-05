# Production Readiness

> Historical local verification snapshot. These test counts and external
> verification statements predate the 2026-12-06 audit; the current readiness
> status is **NOT READY**. See
> [STAGING_VERIFICATION_REPORT.md](./STAGING_VERIFICATION_REPORT.md).

Classification: **NOT READY**.

## Verified locally

- TypeScript, ESLint, Vitest (72 tests), migration validation, dependency
  audit, secret scan, legal-draft gate, and production build passed.
- Four Playwright browser tests passed against the production server. The
  production Docker image built and passed liveness and page smoke checks;
  readiness correctly remained unavailable without external configuration.
- Five canonical migrations applied and replayed on an isolated PostgreSQL 16
  instance.
- Separate temporary app and worker LOGIN identities passed scoped function
  permission tests. Direct SELECT/INSERT/UPDATE/DELETE on private tables was
  denied; idempotency and rollback checks passed.
- The Render Blueprint, worker Cron configuration, readiness/liveness behavior,
  and deployment preflight are implemented in source. Render import and live
  execution have not been tested.
- Deployment preflight correctly rejects the current environment because the
  required external variables are not configured.

## Not verified remotely or in staging

- Current Supabase migration ledger, schema, role grants, TLS login, and live
  feedback/security persistence.
- SMTP provider acceptance and inbox delivery; Upstash connectivity and
  production rate limits.
- Render Blueprint validation, Web Service, Cron scheduling, worker heartbeat,
  alerts, trusted proxy chain, domain, HTTPS, CSP, or HSTS.
- Full hosted feedback/security flows, retry recovery, and terminal-failure
  monitoring.
- Qualified legal approval or independent APK release/signature verification.
- Production deployment, backup/recovery, and rollback.

Do not treat CI, local PostgreSQL, or a successful build as production
verification. Complete the staging checklist and obtain operator/legal
approval before production deployment.
