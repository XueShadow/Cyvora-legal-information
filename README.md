# Cyvora Official Website

Evidence-led product and support website for the Cyvora Android project. The
site distinguishes checked-in source behavior from hosted services and
releases that have not been independently verified.

## Local development

Requirements: Node.js 20.9 or later and npm.

```powershell
Copy-Item .env.example .env.local
npm install
npm run dev
```

Open `http://127.0.0.1:3000`. Keep `NEXT_PUBLIC_SITE_URL` blank for local
development; the site then emits `noindex` metadata, disallows crawling, and
omits the sitemap.

## Quality checks

```powershell
npm run typecheck
npm run lint
npm test
npm run build
```

## Product and publication boundaries

- The Download Center reads published GitHub Releases. It never uses the local
  debug APK as a fallback and offers a stable download only for a verified
  stable release APK asset.
- `GITHUB_API_TOKEN` is optional and server-only. GitHub API errors, rate
  limits, invalid responses, and missing stable APKs remain unavailable states.
- The feedback endpoint requires SMTP and Upstash Redis configuration. It
  stores no public feedback list, accepts no attachments, routes security
  reports to a separate mailbox, and does not return success on a delivery or
  rate-limit failure.
- All legal policy routes are drafts. Do not configure Android sign-up using
  these drafts. Obtain qualified review and approve policy versions before
  publication or signup activation.
- No production domain, public release signature, or hosting environment has
  been configured by this project.

See [DEPLOYMENT.md](./DEPLOYMENT.md) for environment and launch guidance and
[REPOSITORY_AUDIT.md](./REPOSITORY_AUDIT.md) for the source evidence and
verification limits.
