# Cyvora Website Remediation Plan

Audit date: 2026-12-04
Repository: `XueShadow/Cyvora-legal-information`
Starting commit: `afebe4c57a757f5fd4618426f2ca0df57cb2ca47`
Remediation commit: in progress

This plan separates verified code changes from operator-controlled dependencies.

| Finding | Severity | Affected files | Root cause | Required correction | Status | Test evidence | External dependency |
|---|---|---|---|---|---|---|---|
| Stable card could fall back to an older APK | CRITICAL | `src/lib/github/releases.ts`, `src/components/release-center.tsx` | Release selection searched for the newest stable release containing an APK instead of selecting the newest stable release first | Select the newest published stable release; return it as unavailable if it has no APK | Fixed | 32 Vitest tests; release fallback and unrelated-URL regressions | Live GitHub API credentials/rate status |
| Release assets were not checked against the exact tag | HIGH | `src/lib/github/releases.ts` | Asset URL validation used repository-prefix matching | Require the asset URL under the exact `/releases/download/<tag>/` path | Fixed | Release URL regression tests | None |
| Public stable card could advertise unverified integrity metadata | HIGH | `src/components/release-center.tsx` | Integrity metadata was not backed by independent artifact verification | Display unavailable state and never fabricate checksum/fingerprint | Fixed | Component code review; unavailable-state tests | Verified release artifact and checksum/signing evidence |
| Feedback and security mail lacked timeout protection | HIGH | `src/lib/feedback/mail.ts` | Nodemailer transport had no explicit connection, greeting, or socket timeout | Add TLS 1.2 minimum and 10s/20s timeouts | Fixed | Mail unit tests | SMTP account and monitored mailbox |
| Proxy headers were trusted without an explicit deployment trust boundary | HIGH | `src/lib/feedback/rate-limit.ts`, `.env.example` | Forwarded IP headers were derived without configured trust | Default to fail-closed; enable forwarded headers only with `TRUSTED_PROXY=true` and bounded hops | Fixed | Rate-limit unit tests | Host proxy configuration |
| Redis configuration did not reject malformed schemes | MEDIUM | `src/lib/feedback/rate-limit.ts` | URL validation allowed non-HTTP schemes | Restrict Redis REST URLs to HTTP/HTTPS | Fixed | Rate-limit unit tests | Upstash account |
| CSP and opt-in HSTS were not implemented | HIGH | `src/proxy.ts`, `next.config.mjs` | Static headers only; no nonce-capable CSP policy | Start CSP in report-only mode with nonce, add opt-in HSTS only for verified HTTPS production | Fixed; HSTS/CSP enforcement external | 32-unit suite, production build, and 4 E2E tests passed | Verified domain, CSP monitoring, operator approval |
| CI lacked dependency, secret, and legal-draft gates | HIGH | `.github/workflows/ci.yml`, `scripts/check-secrets.mjs`, `scripts/check-legal-drafts.mjs` | Workflow covered build/test only | Add npm audit, secret-pattern scan, legal non-index gate | Implemented | Scripts and workflow execute locally where listed | GitHub Actions execution |
| No admin workflow exists | HIGH | Feedback routes/documentation | Repository has no approved database identity/admin integration | Implement public persistence while leaving the separate admin dashboard safely unavailable; do not create custom admin auth | Implemented public persistence; admin remains external prerequisite | Route/unit tests | Approved identity provider, private database, migration review |
| Legal/operator details were unconfirmed | HIGH | `src/content/site-pages.ts`, legal routes | Evidence did not establish controller identity or approved policy text | Keep all legal pages draft, non-indexed, and no consent configuration | Fixed code gate | Legal Playwright gate/script | Qualified Philippine review and operator approval |
| Live release, signing, SMTP, Upstash, and production HTTPS are unverified | HIGH | Environment and external services | No credentials or release artifacts were available | Configure and verify externally; no production claim | Blocked externally | Local build/E2E only | Operator/infrastructure |
