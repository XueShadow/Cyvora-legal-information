# Deployment and configuration

The website is implemented but not published. No domain or hosting provider
has been selected. Do not deploy it or advertise a production URL until the
operator selects a host, configures the environment, reviews the content, and
completes the release checks below.

## Hosting requirements

Use a Node.js host compatible with Next.js 16 App Router, server-side route
handlers, and incremental revalidation. Build and run from this repository's
root:

```powershell
npm ci
npm run build
npm run start
```

Keep server-only credentials in the host's secret manager. Never use a
`NEXT_PUBLIC_` prefix for SMTP, Upstash, or GitHub API credentials.

## Required publication choices

1. Select and verify a domain and configure HTTPS.
2. Set `NEXT_PUBLIC_SITE_URL` to the canonical HTTPS origin without a trailing
   slash. Until this value is set, the website emits `noindex` metadata,
   disallows crawlers, and returns an empty sitemap.
3. Confirm the GitHub repository setting is the intended public repository.
   `GITHUB_API_TOKEN` is optional; use a read-only token only if the release
   API needs it. Never fall back to a local/debug APK.
4. Configure and test SMTP (`SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`,
   `SMTP_USER`, `SMTP_PASSWORD`, `FEEDBACK_FROM_EMAIL`, and
   `FEEDBACK_TO_EMAIL`) and a distinct `SECURITY_REPORT_TO_EMAIL`. The SMTP
   recipient must explicitly accept the message before the site shows a
   reference; this is not proof of final inbox delivery.
4. Configure `DATABASE_URL` and `DATABASE_SSL=true` for Neon/PostgreSQL.
   The Supabase migrations for public submissions and runtime privileges have
   been applied. Create a separate login role that inherits
   `cyvora_website_runtime`, put its connection string in server-only secret
   storage, and verify database health at `/api/health`.
5. Restrict the security mailbox to authorized reviewers, enforce MFA and
   least privilege through the mail provider, verify monitoring and retention,
   and confirm the mailbox is not a shared/public distribution list. The
   website has no separate admin identity, dashboard, or access-control layer.
6. Configure Upstash REST (`UPSTASH_REDIS_REST_URL`,
   `UPSTASH_REDIS_REST_TOKEN`) and verify rate limiting under the selected
   hosting provider.
7. Configure a trusted proxy that strips and replaces forwarded client-IP
   headers. The feedback endpoint uses the rightmost valid address in
   `X-Forwarded-For` (or `X-Real-IP`) only to derive a keyed rate-limit
   identifier; it does not persist the raw address. The endpoint also checks
   the request Origin against `NEXT_PUBLIC_SITE_URL`. Verify the provider's
   header behavior before enabling feedback. Set `TRUSTED_PROXY=true` only
   after trust is established and set `TRUSTED_PROXY_HOPS` to the verified hop
   count.
8. Confirm public privacy/support/security contact values and that each inbox
   is actively monitored.
9. Obtain qualified Philippine legal review for all draft policies and approve
   final versions. Only then consider updating the Android signup policy URLs
   and version identifiers.

## Feedback and security-report limits

- Feedback is persisted in PostgreSQL/Neon and may also be acknowledged by
  SMTP. This project has no admin-only dashboard, ticket lookup, or
  administrative status/audit workflow. Apply the public-submissions migration
  only after reviewing the database and establishing operator access.
- The requested statuses (`NEW`, `UNDER_REVIEW`, `IN_PROGRESS`, `RESOLVED`,
  `CLOSED`) are not implemented in this public-only persistence workflow.
- Do not add a custom admin password/login to compensate. If a durable
  workflow is later required, first select an established identity provider
  and database, define role separation/RLS, private security-report storage,
  retention/deletion, and immutable administrative audit events, then review
  and apply a migration in the owning system.
- The current forms assign a random reference per request, preserve form input
  on errors, and allow explicit retry. If a network failure happens after the
  recipient mail server accepted the message, retrying may produce a duplicate;
  no durable idempotency record exists.
- Security submissions use the separate `SECURITY_REPORT_TO_EMAIL` address
  and rate-limit bucket. Only enable the channel after restricted access,
  monitoring, retention, and incident-handling procedures are configured
  externally. No vulnerability-report status or response-time promise is made.
- A hidden honeypot and fail-closed Upstash rate limiting provide basic abuse
  controls. No CAPTCHA or automated malware scanning is configured; do not
  accept attachments.

## Security headers and transport

- The application sets `X-Content-Type-Options`, `X-Frame-Options`,
  `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`,
  `Cross-Origin-Resource-Policy`, and `X-Permitted-Cross-Domain-Policies`.
- The proxy emits nonce-based `Content-Security-Policy-Report-Only` by default.
  Set `CSP_ENFORCE=true` only after browser testing confirms legitimate
  functionality. The app does not enable HSTS unless `HSTS_ENABLED=true` and
  `NEXT_PUBLIC_SITE_URL` is HTTPS. Do not enable HSTS preload/includeSubDomains
  until domain ownership and HTTPS readiness are confirmed.

## Secrets and public values

| Variable | Scope | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | Public | Canonical origin, indexability, sitemap and canonical links |
| `NEXT_PUBLIC_PRIVACY_CONTACT_EMAIL` | Public | Contact shown for privacy requests; confirm it is monitored |
| `NEXT_PUBLIC_SUPPORT_EMAIL` | Public | Optional published support contact |
| `NEXT_PUBLIC_SECURITY_EMAIL` | Public | Optional public security contact; do not enable until monitored |
| `GITHUB_REPOSITORY` | Server | Repository queried for release metadata; defaults to `XueShadow/Cyvora` |
| `GITHUB_API_TOKEN` | Server secret | Optional read-only GitHub token for release API limits |
| `DATABASE_URL` | Server secret | Neon/PostgreSQL submission persistence |
| `DATABASE_SSL` | Server config | Set `true` for verified PostgreSQL TLS |
| `SMTP_*`, `FEEDBACK_*`, `SECURITY_REPORT_TO_EMAIL` | Server secrets/config | Validated feedback email delivery and separate security routing |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Server secrets | Durable rate limiting; required before accepting submissions |

Use `.env.example` as the variable-name reference. Do not copy real credentials
into that file or commit `.env.local`.

## Post-deployment verification

- Confirm the canonical host redirects HTTP to HTTPS and serves the expected
  `robots.txt` and `sitemap.xml`.
- Verify deployed security headers, TLS, and the reviewed CSP/HSTS policy at the
  selected host. Do not infer this from local response headers.
- Check that draft legal pages remain `noindex` and are clearly labeled.
- Verify an inaccessible/rate-limited GitHub API response leaves download
  buttons unavailable; confirm a prerelease is never described as stable.
- Verify an APK link points to a GitHub release asset under the expected
  repository. Publish checksums and signing fingerprints only after they are
  generated from and matched against the release artifact.
- Submit harmless test messages and verify recipient acceptance, separate
  mailbox routing, reference behavior, rate limits, safe logs, and the absence
  of public submission records. Never use a real vulnerability report as a
  test.
- Re-test the feedback endpoint with missing SMTP or Redis and confirm it
  returns an error, never a success-shaped response.
- Recheck privacy copy, security disclosure contact, legal approval, Android
  policy URL/version configuration, and account signup gating before any
  release announcement.
