# Cyvora Official Website

Evidence-led product and support website for the Cyvora Android project. The
site distinguishes checked-in source behavior from hosted services and
releases that have not been independently verified.

## Local development

Requirements: Node.js 22 or later (below 25) and npm 10 or later.

```powershell
Copy-Item .env.example .env.local
npm install
npm run dev
```

Open `http://127.0.0.1:3000`. Keep `NEXT_PUBLIC_SITE_URL` blank for local
development; the site then emits `noindex` metadata, disallows crawling, and
returns an empty sitemap.

Next.js loads `.env.local` from the website project root for local startup.
The standalone notification worker loads that same file through Next's
environment loader before validating its configuration. It requires
`DATABASE_WORKER_URL` and never falls back to `DATABASE_URL`. Set the two URLs
to their separate login identities and keep both TLS flags enabled with a valid
local Supabase CA path. The file is git-ignored and must not be committed.
Database credentials must remain server-side and must not use a `NEXT_PUBLIC_`
name. The notification retry command processes queued notifications and sends
email; do not use it as a health check or run it against production for local
verification.
The worker also requires an explicit deployment stage. Production delivery is
restricted to the production worker database fingerprint, while staging is
non-delivery-only and requires an explicit staging fingerprint.
`DEPLOYMENT_ENV` must agree with `NOTIFICATION_WORKER_STAGE`. Missing
or contradictory deployed markers fail closed. Staging never authorizes email
transport, even if residual SMTP variables or a delivery override are present.

Use the read-only `/api/health` endpoint to check the application and worker
database identity, TLS session, permissions, and recent worker heartbeat. It
does not claim notifications, send email, or write a heartbeat. An empty
heartbeat result is reported as stale/unknown; the current database health
function does not expose enough information to distinguish a worker that has
never started from one that is currently running or has an older completion.

## Quality checks

```powershell
npm run typecheck
npm run lint
npm test
npm run build
npm run e2e
npm run check:deployment
npm run audit:dependencies
npm run audit:secrets
npm run check:legal
npm run validate:release
```

`npm run check:deployment` requires the deployment environment variables; a
local run without them is expected to report missing configuration.

## Product and publication boundaries

- The Download Center reads published GitHub Releases. It never uses the local
  debug APK as a fallback and offers a stable download only for a verified
  stable release APK asset.
- `GITHUB_API_TOKEN` is optional and server-only. GitHub API errors, rate
  limits, invalid responses, and missing stable APKs remain unavailable states.
- The production feedback endpoint requires SMTP and Upstash Redis configuration.
  Staging feedback/security email is blocked by centralized deployment policy
  and the staging Blueprint contains no SMTP variables. The endpoint
  persists submissions in the Cyvora Supabase PostgreSQL database before
  acknowledging success, accepts
  no attachments, routes security reports through a separate endpoint/table/
  mailbox, and exposes only a public reference. SMTP receipt is not inbox
  delivery or review status. See `DEPLOYMENT.md` and `docs/FEEDBACK_WORKFLOW.md`.
- The private security-report workflow creates no public issue and makes no
  response-time promise. Configure a restricted security mailbox before
  inviting sensitive reports.
- All legal policy routes are drafts. Do not configure Android sign-up using
  these drafts. Obtain qualified review and approve policy versions before
  publication or signup activation.
- The public Render endpoint responds, but the Render service configuration
  and deployed commit have not been verified through the dashboard. The public
  GitHub Releases API returned no releases in the 2026-12-06 audit, so no APK
  signature or checksum is available to verify.

The database schema is maintained in the Cyvora backend repository's
[`supabase/migrations`](https://github.com/XueShadow/Cyvora/tree/main/supabase/migrations).
Website migrations are mirrored under `supabase/migrations/` for this
standalone repository and are checked against the canonical migrations when
both repositories are present in the workspace.

See [DEPLOYMENT.md](./DEPLOYMENT.md) for environment and launch guidance and
[REPOSITORY_AUDIT.md](./REPOSITORY_AUDIT.md) for the source evidence and
verification limits.
