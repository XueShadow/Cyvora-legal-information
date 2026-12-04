# Cyvora Website Staging Verification Report

## Baseline

- Latest remote/local commit: `d4dfd4a3c56866093797645a4395f3a8b8ef8134`
- `origin/main` still points to this commit; this task's changes are uncommitted
  and have not been pushed.
- Repository: `XueShadow/Cyvora-legal-information`
- Supabase project: `srpbpmbnfqkpaqijycqw`
- Live origin: `https://cyvora-legal-information.onrender.com`
- Environment: production Render endpoint; staging verification remains incomplete
- No services were provisioned, no production deployment occurred, and no
  production migration history, role, permission, or password was changed.

## Read-only migration reconciliation

The read-only Supabase migration listing and ledger inspection identify:

- Remote version `20261204091134` for the reconciled role migration
- Local migration `202612040006_reconcile_database_login_roles.sql`
- The remote record's name and recorded statements match that local migration
  even though the recorded remote version differs from the local filename
  prefix.
- Only `20261203183328` as an exact local/remote match
- Remote version `20261203185623` for the migration corresponding to local
  `202612040002`

Result: this is a version-recording mismatch for an already-applied migration,
not an unapplied schema change. Preserve the 41-row production ledger and
schema; do not run `supabase db push`, migration repair, or production SQL to
make the version strings align. The other remote history entries are not
represented by this website-only repository.

## Verification table

| Component | Status | Evidence |
|---|---|---|
| Repository validation | PASS | Standalone repository fetched; local and `origin/main` are both `d4dfd4a3c56866093797645a4395f3a8b8ef8134`. |
| Production build | PASS | `npm run build` completed successfully. |
| TypeScript | PASS | `npm run typecheck` passed. |
| ESLint | PASS | `npm run lint` passed. |
| Unit and route tests | PASS | 102 passed across 18 files. |
| Playwright | PASS | 4 tests passed. |
| Migration validation | PASS | 45 canonical migrations validated and ordered. |
| Supabase Node tests | PASS | 129 passed, 0 failed. |
| Worker syntax | PASS | `node --check scripts/retry-notifications.mjs` passed. |
| Dependency audit | PASS | 0 production vulnerabilities reported. |
| Secret scan | PASS | No credible credentials found in tracked text files. |
| Legal publication gate | PASS | Draft/non-indexable publication gate passed. |
| Staging Blueprint | PASS | YAML parsed; service names, Cron command/schedule, and exclusion of `DATABASE_URL` from Cron verified. |
| Deployment preflight | BLOCKED | Exited 1 because all staging-only variables are absent; no values or credentials were supplied. |
| PostgreSQL migration replay/integration | BLOCKED | `psql` is not installed and Docker daemon is unavailable. |
| Deno checks | BLOCKED | Deno is not installed; no Deno check was run. |
| Remote role/function/table architecture | PASS | Read-only remote checks confirmed role flags, intended memberships/function boundaries, and no direct private-table grants. This does not verify login passwords or live connections. |
| Application database connection | BLOCKED | Current live health reports `invalid`; no connection was attempted from this audit. |
| Worker database connection | BLOCKED | Current live health reports `invalid`; no connection was attempted from this audit. |
| Database TLS connection | BLOCKED | Live health reports TLS configuration `enabled`, but both connections are `not_checked`; certificate-verified live TLS is unverified. |
| Migration history | PASS / NO MUTATION | The exact mapping is documented above; no migration history change was needed or made. |
| Upstash Redis | BLOCKED | Current live health reports `unavailable`; no staging credentials or database are available. |
| Feedback rate-limit configuration | BLOCKED | No verified staging proxy chain or Upstash configuration. |
| SMTP authentication/delivery | NOT TESTED | Live health reports settings `configured` only. No controlled test recipient was approved and no message was sent. |
| Render staging Cron | BLOCKED | Only the Blueprint definition is prepared. No staging service or scheduled execution exists; Cron plan may incur charges. |
| Worker heartbeat | BLOCKED | Current live health reports `unavailable`. |
| Live feedback/support pages | PASS | GET `/feedback` and `/support` returned HTTP 200; no submissions were sent. |
| Live liveness/readiness | PASS / BLOCKED | `/api/health/live` returned HTTP 200; `/api/health` returned HTTP 503 (`unavailable`). |

## Live health evidence

At the latest read-only check:

- `/api/health/live`: HTTP 200, status `alive`
- `/api/health`: HTTP 503, status `unavailable`
- `/feedback`: HTTP 200
- `/support`: HTTP 200

The current readiness response reports application and worker database
configuration `invalid`, TLS flags `enabled` but connections/schema/permissions
not checked, Redis unavailable, SMTP settings configured, scheduler
unconfigured, and heartbeat unavailable. No secrets or raw environment values
were retrieved.

## Operator action checklist

Follow [`STAGING_SETUP_GUIDE.md`](./STAGING_SETUP_GUIDE.md) only after an
isolated staging database and Redis are available and any Render Cron cost is
authorized. The current `$0/month` constraint prohibits provisioning the
prepared Cron service. Never point staging at the production Supabase project.

## Final decision

**STAGING BLOCKED**

Repository-level checks pass except validations blocked by missing local
PostgreSQL/Deno tooling and staging secrets. The live production service is
alive but not ready. Isolated staging dependencies do not exist; production
database/worker URLs currently report invalid configuration, Redis is
unavailable, SMTP has not been tested, and no Cron, heartbeat, or staging
submission has been verified. No production service was changed or deployed.
