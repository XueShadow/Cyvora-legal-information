# Public Website Audit Report

## Snapshot

- Repository: `XueShadow/Cyvora-legal-information`
- Branch: `main`
- HEAD observed before this working-tree change:
  `d0ba2d3153ec1a6f6986adbac4e311b3274157aa`
- The recorded checks describe this source snapshot only; no external
  deployment is implied.
- The prior remote migration ledger observation was not refreshed during this
  work.

> Historical snapshot: this report predates the 2026-12-04 remote application
> of migration 006. Current database, Render-health, and local-validation
> results are recorded in [FINAL_IMPLEMENTATION_REPORT.md](./FINAL_IMPLEMENTATION_REPORT.md)
> and [RENDER_DEPLOYMENT.md](./RENDER_DEPLOYMENT.md).

## Implemented and locally verified

- PostgreSQL-backed feedback and separate private security-report persistence
  through narrowly granted `SECURITY DEFINER` functions.
- Application and notification worker use separate database URLs and privilege
  groups; the worker login inherits its narrowly scoped worker role.
- Bounded notification claims, retry/terminal state handling, safe worker
  errors, and heartbeat observability.
- Readiness distinguishes website, database schema and application permissions,
  worker connection and permissions, SMTP configuration, Redis, scheduler
  assertion, heartbeat freshness, and terminal failures. Liveness is separate.
- Feedback requests fail closed when private delivery dependencies are absent;
  SMTP failures remain retryable rather than being marked as skipped.
- Trusted proxy parsing requires explicitly configured hops and uses only the
  configured forwarding header; no arbitrary `X-Real-IP` fallback is used.
- Render Blueprint and operator setup guidance are present. They have not been
  imported or exercised against a Render account.

Five migration files applied and replayed successfully against an isolated
PostgreSQL 16 container. Separate temporary LOGIN identities verified feedback
and security persistence, worker claim/update/heartbeat, duplicate
idempotency, transaction rollback, and denial of direct private-table
SELECT/INSERT/UPDATE/DELETE. `anon` and `authenticated` could not read private
security reports; tested `SECURITY DEFINER` functions have pinned search paths
and are not executable by those roles. These are local database results, not
remote Supabase results.

## External verification not performed

- No fresh query of the Supabase migration ledger, remote schema, roles, or
  function privileges was made. The last reported ledger observation includes
  versions `20261203183328`, `20261203185623`, `20261203192053`,
  `20261203195504`, `20261203201528`, and `20261203202105`, with the last two
  both naming `202612040005_worker_observability`.
- The operator reports SMTP is configured in Supabase. The website runtime
  still needs the provider's SMTP values entered separately in Render; no
  Render SMTP connection or inbox receipt was verified.
- No Supabase database login credentials, Upstash connection, Render Blueprint
  import, Cron execution, custom domain/HTTPS, or staging workflow was verified.
- The Android release APK, signature, checksum, and version metadata were not
  independently verified in this work.
- Legal pages remain explicitly draft; qualified legal review and approval are
  required before publication.
- No production deployment or production migration was performed.

## Verification state

Historical local checks recorded before the 202612040006 role-reconciliation
migration was added:

- TypeScript: passed.
- ESLint: passed.
- Vitest: 72 tests passed across 14 files.
- PostgreSQL 16: five migrations applied and replayed; separate login and
  privilege tests passed.
- Migration static validation: passed for five files at that earlier revision.
- Dependency audit: passed with 0 production vulnerabilities.
- Secret scan: passed.
- Legal draft publication gate: passed.
- Production build: passed.
- Playwright E2E: 4 passed against the production server.
- Docker production image smoke: passed for homepage, feedback, liveness
  (`200`), and readiness (`503` without configured dependencies).
- Deployment preflight: exited `1` as expected because required Render,
  database, SMTP, Redis, proxy, and scheduler settings are absent; it listed
  missing variable names without printing values.
- GitHub Actions: no run URL was verified for this working tree.

## Classification

**NOT READY** for staging or production until all required external staging
checks are completed.
