# Deployment and configuration

The website is implemented but not published. No domain or hosting provider
has been selected. Do not deploy it or advertise a production URL until the
operator selects a host, configures the environment, reviews the content, and
completes the release checks below.

## Hosting requirements

Use a Node.js host compatible with Next.js 16 App Router, server-side route
handlers, and incremental revalidation. Build and run from `website/`:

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
   `FEEDBACK_TO_EMAIL`) and a distinct `SECURITY_REPORT_TO_EMAIL`.
5. Configure Upstash REST (`UPSTASH_REDIS_REST_URL`,
   `UPSTASH_REDIS_REST_TOKEN`) and verify rate limiting under the selected
   hosting provider.
6. Configure a trusted proxy that strips and replaces forwarded client-IP
   headers. The feedback endpoint uses the rightmost valid address in
   `X-Forwarded-For` (or `X-Real-IP`) only to derive a keyed rate-limit
   identifier; it does not persist the raw address. The endpoint also checks
   the request Origin against `NEXT_PUBLIC_SITE_URL`. Verify the provider's
   header behavior before enabling feedback.
7. Confirm public privacy/support/security contact values and that each inbox
   is actively monitored.
8. Obtain qualified Philippine legal review for all draft policies and approve
   final versions. Only then consider updating the Android signup policy URLs
   and version identifiers.

## Secrets and public values

| Variable | Scope | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | Public | Canonical origin, indexability, sitemap and canonical links |
| `NEXT_PUBLIC_PRIVACY_CONTACT_EMAIL` | Public | Contact shown for privacy requests; confirm it is monitored |
| `NEXT_PUBLIC_SUPPORT_EMAIL` | Public | Optional published support contact |
| `NEXT_PUBLIC_SECURITY_EMAIL` | Public | Optional public security contact; do not enable until monitored |
| `GITHUB_REPOSITORY` | Server | Repository queried for release metadata; defaults to `XueShadow/Cyvora` |
| `GITHUB_API_TOKEN` | Server secret | Optional read-only GitHub token for release API limits |
| `SMTP_*`, `FEEDBACK_*`, `SECURITY_REPORT_TO_EMAIL` | Server secrets/config | Validated feedback email delivery and separate security routing |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Server secrets | Durable rate limiting; required before accepting submissions |

Use `.env.example` as the variable-name reference. Do not copy real credentials
into that file or commit `.env.local`.

## Post-deployment verification

- Confirm the canonical host redirects HTTP to HTTPS and serves the expected
  `robots.txt` and `sitemap.xml`.
- Check that draft legal pages remain `noindex` and are clearly labeled.
- Verify an inaccessible/rate-limited GitHub API response leaves download
  buttons unavailable; confirm a prerelease is never described as stable.
- Verify an APK link points to a GitHub release asset under the expected
  repository. Publish checksums and signing fingerprints only after they are
  generated from and matched against the release artifact.
- Submit a harmless test suggestion and confirm delivery, rate-limit behavior,
  safe logs, and no public feedback record. Test the security mailbox routing
  using non-sensitive test content.
- Re-test the feedback endpoint with missing SMTP or Redis and confirm it
  returns an error, never a success-shaped response.
- Recheck privacy copy, security disclosure contact, legal approval, Android
  policy URL/version configuration, and account signup gating before any
  release announcement.
