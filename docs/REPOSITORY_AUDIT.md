# Repository Audit

Audit snapshot: 2026-12-06
Repository: `XueShadow/Cyvora-legal-information`
Local branch: `work/website-readiness-staging` at `f689715`
Remote `main`: `30754f85`; remote staging branch: `f689715`

This standalone Next.js repository is distinct from the main Cyvora
application/backend repository. This document records source and read-only
observations only; it does not assert Render deployment readiness.

## Source and CI evidence

- Production Blueprint services target `main`; the staging Blueprint is
  corrected locally to target `work/website-readiness-staging`. That correction
  is uncommitted, so the remote staging branch still contains the previous
  `main` target.
- Database application and worker identities are separate. URL parsing rejects
  privileged/shared identities, and both pools require certificate and
  hostname verification with `rejectUnauthorized: true`.
- Worker startup is fail-closed. Staging requires explicit non-delivery mode,
  a staging host/project fingerprint, and no production fingerprint. The
  staging Cron Blueprint has no `DATABASE_URL` or SMTP variables and does not
  claim or send notifications in non-delivery mode.
- SMTP, Upstash, and database credentials remain server-side; `.env.local` is
  not tracked. Trusted proxy headers are used only with explicit configuration.
- Legal pages remain drafts. The download UI only offers a verified stable APK
  release asset; no local development APK fallback is used.
- The latest GitHub Actions run on the merged `main` commit `30754f85`
  succeeded. It covered typecheck, lint, tests, migration replay, secret scan,
  legal gate, build, Docker smoke, and Playwright.

## Read-only production database findings

- The six role flags and intended role hierarchy were verified. Only
  `cyvora_app_login` and `cyvora_worker_login` can log in; all six website
  roles are non-superuser, cannot create roles/databases, do not replicate,
  and do not bypass RLS.
- All 114 public tables have RLS enabled. The application and worker login
  roles have no direct privileges on the four private website tables. Their
  function permissions match the intended application/worker split.
- Supabase reported one security warning for
  `public.withdraw_family_consent(uuid)`, which is intentionally executable
  by authenticated users. Its body checks the caller's MFA state and only
  updates consent rows owned by `auth.uid()`; its schema references are
  qualified and its search path is empty. The warning remains an advisor
  finding, not evidence of an exploitable issue from this source review.
- There are 41 remote migration-ledger rows, 45 canonical migration files in
  the parent repository, and six website migration files here. Five canonical
  migrations are absent by name from the remote ledger; the worker
  observability name is duplicated. This is ledger evidence only and does not
  establish schema drift or statement equivalence. No migration was run.
- No active sessions for either login role were present when queried. The
  worker-health function returned no recent records, and the heartbeat table
  had no rows. No actual application/worker authentication or TLS session was
  verified.

## Public and provider checks

- Public GETs returned HTTP 200 for `/`, `/support`, `/feedback`, `/download`,
  `/faq`, `/security`, `/compatibility`, `/releases`, `/legal`,
  `/legal/privacy-policy`, and `/legal/terms-of-service`.
- `/api/health/live` returned HTTP 200. `/api/health` returned HTTP 503:
  application and worker DB connections unavailable, worker permissions
  unchecked, scheduler unconfigured, and heartbeat unavailable. Redis ping
  was ready; feedback rate-limit configuration was unavailable; SMTP was
  configured only.
- `/robots.txt` disallows all crawlers and `/sitemap.xml` is empty. Legal
  pages are draft and non-indexed. The public GitHub Releases API returned
  zero releases.
- Render dashboard/service settings, deployed commit, environment-variable
  presence, CA Secret Files, Cron schedule/history, and staging/production
  credential separation were not verified. Render CLI/dashboard access was
  unavailable.
- One active Upstash database was visible in the authorized account; its
  relationship to the public website and any staging environment is unknown.
  No SMTP authentication or delivery test was performed.

## Classification

**NOT READY** for staging or production. The source branch strategy and worker
guardrails are present, but the staging branch correction must be published
before Render can consume it. Resolve Render access, isolated staging
dependencies, application/worker DB connectivity, CA Secret Files, SMTP
separation, trusted proxy configuration, and a recorded non-delivery staging
heartbeat before considering deployment. See
[STAGING_VERIFICATION_REPORT.md](./STAGING_VERIFICATION_REPORT.md) for the
full evidence and operator checklist.
