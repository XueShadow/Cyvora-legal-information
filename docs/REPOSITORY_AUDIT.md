# Repository Audit

Audit date: 2026-12-04
Repository: `XueShadow/Cyvora-legal-information`

This standalone Next.js repository is not the main Cyvora application
repository. The main application/backend evidence is reviewed only for accurate
website claims.

## Verified in this repository

- A CRITICAL stable-release fallback bug was fixed: the newest stable release
  is selected first, and older stable releases are never substituted.
- APK asset URLs must belong to the configured repository and exact release tag.
- The stable card has no fabricated checksum or signing-fingerprint values.
- Feedback and security reports use separate strict API routes, recipients,
  references, and rate-limit namespaces.
- SMTP credentials remain server-side, TLS is required for STARTTLS, and
  recipient acceptance is checked.
- Forwarded IP headers are not trusted unless `TRUSTED_PROXY=true` is configured.
- CSP is report-only by default and HSTS is opt-in.
- Legal pages remain draft and non-indexed.
- Unit, route, build, and browser tests are automated in GitHub Actions.

## Not verified

- Live GitHub release metadata currently could not be retrieved because public
  API requests are rate-limited.
- No public stable APK exists in verified release evidence.
- No SMTP, Upstash, production domain, proxy, or HSTS deployment was tested.
- No legal operator identity or approval was supplied.
- No persistent feedback database or admin identity is implemented.
