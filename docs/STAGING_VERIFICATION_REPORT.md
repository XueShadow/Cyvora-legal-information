# Cyvora Website Staging Verification Report

Audit snapshot: 2026-12-06
Repository: `XueShadow/Cyvora-legal-information`
Local branch: `work/website-readiness-staging`
Local and remote staging commit: `f689715b32e64c5f454ee3e031b16961ae202726`
Remote production branch commit: `30754f85d574a0250226734112783239594761d3`

This report records source review and read-only checks. No Render setting,
database schema, role, credential, or migration history was changed. No
worker was executed, no notification was processed, no email was sent, and no
deployment or push occurred during this audit.

## Git and branch strategy

- Production `render.yaml` keeps both production services on `main`.
- The local `render.staging.yaml` now targets
  `work/website-readiness-staging` for both staging services. This approved
  correction is uncommitted. The remote staging branch still contains the
  earlier `main` branch value, so Render cannot consume the correction until it
  is explicitly committed and published.
- Remote `main` is merge commit `30754f85`; it contains
  `f689715b32e64c5f454ee3e031b16961ae202726` and has the same source tree.
  The local `main` branch is three commits behind `origin/main`. The current
  staging branch matches its upstream and is not ahead or behind.
- The latest GitHub Actions run on the merged production commit succeeded,
  including unit/route tests, typecheck, lint, migration replay, secret scan,
  legal gate, build, Docker smoke, and Playwright.
- No merge, rebase, cherry-pick, commit, or push was performed in this audit.

## Render account status

**NOT VERIFIED.** Render CLI and authenticated dashboard/API access were
unavailable. The following cannot be confirmed from repository files or public
health responses:

- Production/staging Web and Cron service existence, repository, branch, and
  deployed commit.
- Required environment-variable names configured on each service.
- PostgreSQL CA Secret File presence and mount path.
- Production/staging SMTP and Redis credential separation.
- Actual Cron schedule and execution history.

The Render YAML is desired source configuration, not evidence that services
have been imported or configured. A previous payment-gate observation from
2026-12-04 is historical and was not rechecked.

## Public website GET checks

All requests were read-only GETs; no form was submitted.

| Endpoint | HTTP | Result |
|---|---:|---|
| `/` | 200 | HTML page served |
| `/support` | 200 | HTML page served |
| `/feedback` | 200 | HTML page served |
| `/download` | 200 | HTML page served |
| `/faq` | 200 | HTML page served |
| `/security` | 200 | HTML page served |
| `/compatibility` | 200 | HTML page served |
| `/releases` | 200 | HTML page served |
| `/legal` | 200 | Legal center served |
| `/legal/privacy-policy` | 200 | Draft policy served |
| `/legal/terms-of-service` | 200 | Draft policy served |
| `/feedback/privacy` | 200 | Privacy notice served |
| `/api/health/live` | 200 | `alive` |
| `/api/health` | 503 | `unavailable` |
| `/robots.txt` | 200 | `Disallow: /` |
| `/sitemap.xml` | 200 | Empty URL set |

Legal content remains draft and not approved for publication. The public
GitHub Releases API returned zero releases; no stable APK asset, signature, or
checksum is available to verify. The empty sitemap and robots exclusion are
consistent with the current non-publication gate, not evidence of SEO
readiness.

## Readiness and dependency findings

The current public readiness response reports:

| Check | Result | Meaning |
|---|---|---|
| Website process | `alive` | Liveness is independent of external dependencies. |
| Application DB | `unavailable` | URL/TLS configuration passed shape checks, but the query did not connect. |
| Application TLS | `enabled` | TLS options are configured; no successful handshake was observed. |
| Application schema/permissions | `not_checked` | Connection failure prevented these checks. |
| Redis | `ready` | The deployed process successfully pinged its configured Redis endpoint. |
| Feedback rate limit | `unavailable` | Redis is reachable, but the production trusted-proxy configuration gate is not satisfied. |
| SMTP | `configured` | Required setting shape is present; authentication and delivery were not tested. |
| Worker DB | `unavailable` | Worker URL/TLS shape passed, but the query did not connect. |
| Worker permissions | `not_checked` | Connection failure prevented the permission query. |
| Scheduler | `unconfigured` | The web process does not report the scheduler assertion as enabled. |
| Worker heartbeat | `unavailable` | The web process cannot read worker health through its unavailable worker connection. |

`/api/health/live` succeeds because it only returns process liveness.
`/api/health` correctly remains 503 until the application database, trusted
rate-limit configuration, worker identity/TLS/permissions, scheduler
assertion, and a successful recent worker run are all verified. Readiness
requirements were not weakened.

The response omits `notificationWorker.identity`, although the current
repository source includes that field. This is evidence that the public
service may be serving an older code version; the exact deployed commit cannot
be established without Render access.

Redis ping succeeds while rate-limit readiness fails. Source requires the
valid Redis configuration plus `TRUSTED_PROXY=true` and an integer
`TRUSTED_PROXY_HOPS` from 1 through 10 in production. The exact Render values
are not exposed and must not be guessed; verify the real proxy chain before
enabling trusted-proxy parsing.

## Read-only Supabase evidence

- Only the application and worker login roles have `LOGIN`; all six website
  roles are non-superuser, cannot create roles or databases, do not replicate,
  and do not bypass RLS.
- Application permissions allow feedback/security persistence and notification
  status update, but not notification claiming, heartbeat, or worker-health
  reads. Worker permissions allow claim/update/heartbeat/health, but not
  feedback/security persistence.
- The two login roles have no direct `SELECT`, `INSERT`, `UPDATE`,
  `REFERENCES`, `DELETE`, `TRUNCATE`, or `TRIGGER` privileges on the four
  private website tables.
- All 114 public tables have RLS enabled; none had `FORCE ROW LEVEL SECURITY`.
- The database reported 60 maximum connections, 3 superuser-reserved, and 15
  visible sessions at query time; zero sessions belonged to either website
  login. No connection exhaustion was observed in that snapshot. Both login
  roles have the default unlimited per-role connection limit, so bursts cannot
  be ruled out from this sample.
- The read-only worker-health function returned zero records within its
  30-minute window, the heartbeat table contained zero rows, and the aggregate
  terminal-failure count was zero. This proves no worker heartbeat has been
  persisted in this database; it does not identify whether Cron is absent or
  the worker fails before its first heartbeat.
- PostgreSQL logs contained no `ERROR`, `FATAL`, or `PANIC` rows in the
  sampled one-hour interval. This does not rule out failures before the
  database receives a connection.
- No connection was made using production application or worker credentials.
  Consequently, `current_user`, `current_database()`, and `pg_stat_ssl` were
  not verified for either application identity.

Source uses separate database URLs and strict TLS options: CA-chain and
hostname verification, `rejectUnauthorized: true`, and TLS 1.2 minimum.
Production application and worker URLs are now pinned in source to the
known production pooler host, project ref, port `5432`, and database
`postgres`. Staging can pin an isolated host/project/ref, port `5432`, and
database `postgres` through `DATABASE_EXPECTED_*` variables. Render-side
CA-file presence and an actual TLS handshake remain unverified.

## Staging worker and email safety

- The staging Cron blueprint targets `work/website-readiness-staging`, runs
  every five minutes, sets `NOTIFICATION_WORKER_STAGE=staging` and
  `NOTIFICATION_WORKER_NON_DELIVERY=true`, and does not define `DATABASE_URL`
  or SMTP variables.
- Worker startup requires the dedicated worker login and strict TLS. Staging
  mode rejects the production Supabase host/project fingerprint and refuses
  startup if staging delivery is explicitly enabled. The non-delivery
  lifecycle records its heartbeat without claiming notifications, creating an
  SMTP transport, or sending mail.
- The staging **web** blueprint now removes SMTP settings and sets
  `NOTIFICATION_WORKER_STAGE=staging`,
  `NOTIFICATION_WORKER_NON_DELIVERY=true`, and
  `NOTIFICATION_WORKER_ALLOW_STAGING_DELIVERY=false`.
- Feedback/security mail configuration also fails closed in staging
  non-delivery mode even if process SMTP values happen to remain present.
- The deployment checker allows staging non-delivery to omit SMTP and requires
  isolated database endpoint pinning variables for port `5432` and database
  `postgres`.

## Migration history

The production ledger has 41 rows; the parent repository has 45 canonical
migration files; this website repository has six website migrations. Five
canonical migrations are absent by name from the remote ledger:

- `202612020007_database_security_audit_fixes`
- `202612020008_write_action_limits`
- `202612020009_admin_view_mfa_hardening`
- `202612030001_async_full_scan_jobs`
- `202612030002_harden_background_job_accounting`

The remote ledger contains duplicate entries named
`202612040005_worker_observability` at versions `20261203201528` and
`20261203202105`. Website migration versions/names also differ from local
filenames. Ledger metadata does not prove SQL statement equivalence or whether
the five absent migrations were applied outside the migration runner. No
schema or migration operation was performed. Do not run `db push`,
`--include-all`, or migration repair from this website subrepository.

## Security advisory

Supabase reports one warning: authenticated users can execute the
`SECURITY DEFINER` function `public.withdraw_family_consent(uuid)`. This is
intended for a signed-in user to withdraw their own consent. The inspected
function checks `auth.uid()`, the private MFA gate, and ownership of the
target consent row; it uses an empty search path and schema-qualified
references. No exploit was identified from the reviewed function body. The
advisor warning remains documented and should be re-evaluated if its intended
authenticated API changes.

## Blockers and required operator evidence

1. Make the staging branch correction available to Render only after the
   required review and explicit publication approval.
2. In Render, verify the four services, branch/commit, environment-variable
   names, CA Secret File mount paths, isolated staging credentials, Cron
   schedule, and Cron history.
3. Configure and verify separate staging Supabase and Upstash resources. Do
   not copy production credentials into staging. The staging web no-email
   source correction is complete and documented; configure isolated
   `DATABASE_EXPECTED_*` values and do not add staging SMTP credentials.
4. Obtain sanitized Render database connection diagnostics. The current
   application health code catches connection errors without exposing an
   error category. To distinguish authentication, pooler/network, TLS,
   identity, grants, or exhaustion, operator logs need a timestamp plus a
   sanitized exception class/code or PostgreSQL SQLSTATE. Useful categories
   include PostgreSQL `28P01`/`28000` for authentication, `42501` for
   permission denial, `53300` for connection exhaustion, and Node `ECONNREFUSED`,
   `ETIMEDOUT`, DNS, or TLS certificate errors for connection setup. Also
   verify `current_user`, `current_database()`, and `pg_stat_ssl` after a
   successful connection. Never provide a URL, password, token, certificate,
   query parameters, or raw provider response.
5. After approved staging configuration, verify application and worker
   identity/TLS/permissions independently, then run only a cost-approved
   staging non-delivery Cron and confirm a persisted heartbeat. Do not run
   production worker jobs.
6. Resolve legal approval, public release verification, custom-domain/HTTPS,
   rollback, and monitoring requirements before public production readiness.

## Local validation results

All local checks were run from `website/`. No database connection, worker,
notification processing, or email delivery was performed.

- PASS — focused Render blueprint test: 1 file, 3 tests.
- PASS — `npm test`: 22 files, 141 tests.
- PASS — `npm run typecheck`.
- PASS — `npm run lint`.
- PASS — `npm run validate:migrations`: 45 canonical migration files ordered;
  PostgreSQL replay remains a separate CI check.
- PASS — `npm run check:legal`.
- PASS — `npm run audit:secrets`: no credible credentials in Git-tracked text.
- PASS — `npm run audit:dependencies`: zero production vulnerabilities.
- PASS — `npm run build`: all secret-like process variables and all variable
  names from `.env.local` were blanked; the production build used only the
  local test origin `http://localhost:3000`. Next reported `.env.local` as a
  loaded file, but its values were blanked before the build.
- PASS — `npm run e2e`: 4 tests against the sanitized production build,
  including fail-closed live feedback endpoints. A prior production-mode
  attempt returned 403 because its baked site origin did not match the local
  test origin; rebuilding with the local origin made the intended check pass.
- PASS — client asset scan found no `.env.local` values of at least eight
  characters in `.next/static`.
- BLOCKED — `npm run check:deployment`: with local environment values blanked,
  it correctly reported the required database, SMTP, Redis, proxy, and worker
  configuration as missing. No production readiness conclusion can be drawn
  from this sanitized local run.
- PASS — `git diff --check` after removing report-header trailing whitespace.

Render account state, mounted CA files, deployed commits, real credentials,
database authentication, successful TLS handshakes, Cron history, and
production readiness remain externally unverified.
