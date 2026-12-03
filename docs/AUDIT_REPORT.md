# Public Website Audit Report

Starting commit: `9fa0766c65ab056137191088503912385d7e5d08`
Latest implementation commit: rendered in Git after this deployment-remediation commit
Audit date: 2026-12-04

## Existing functionality
- Next.js App Router public information, support, documentation, FAQ,
  feedback, security, release, and draft legal routes.
- GitHub release catalog with repository/tag asset validation.
- Zod validation, SMTP, Upstash rate limiting, honeypot, origin checks.
- Report-only nonce CSP, optional HSTS, and hardened response headers.
- Vitest, Playwright, and GitHub Actions quality checks.

## Missing or incomplete areas found
- The email workflow was the only feedback/security storage mechanism.
- Proxy-hop handling did not implement the required trusted chain semantics.
- Security notification emails could include report descriptions.
- A proposed personal Gmail address appeared in public content.
- Secret scanning did not explicitly enumerate all Git-tracked files.
- Legal publication metadata was not structurally validated.
- No database health route or notification retry mechanism existed.

## Changes implemented
- Neon/PostgreSQL-compatible persistence using `DATABASE_URL`.
- Separate feedback and security-report tables.
- Persistent notification records and bounded retry states.
- Persistence-before-success submission behavior.
- Idempotency-key handling and duplicate detection.
- Operator notification retry script.
- CSP reporting directive disabled; no reports are claimed to be collected.
- Correct trusted-proxy hop resolution for IPv4 and IPv6.
- Removed proposed personal Gmail addresses from public content.
- Git-tracked secret scanning and structured legal registry validation.

## External blockers
- No database, SMTP, Redis, GitHub token, domain, TLS, or legal credentials
  can be configured by source code alone.
- No live database login credentials or staging deployment were operated.
- Migration SQL was applied only after explicit Supabase approval and remains
  recorded in the remote migration ledger.
- No live production deployment or notification delivery was verified.
- Remote Supabase migrations are applied and catalog-verified, including
  terminal notification state and separate worker/runtime role shells.

## Verification evidence

- 52 Vitest tests passed across 10 test files.
- 4 Playwright tests passed against the production server.
- TypeScript, ESLint, production build, migration validation, dependency audit,
  secret scan, and legal publication gate passed.
