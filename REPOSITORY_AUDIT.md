# Cyvora Website Repository Audit

Audit date: 2026-12-04
Website repository baseline: `main` at `afebe4c57a757f5fd4618426f2ca0df57cb2ca47`

This report distinguishes source and local test evidence from hosted behavior.
No Supabase project, GitHub release setting, Android signing secret, or
production service was changed or inspected with credentials.

## Repository structure

- This repository root is the standalone Next.js website. The related Android,
  Supabase, Laravel, and `docs/` sources referenced below are in the adjacent
  parent Cyvora worktree, not in this website repository.
- `.github/workflows/ci.yml` in this repository now validates the website.
  The parent repository's own backend CI is separate and is not changed here.
- No production domain or website hosting configuration is present.
- Worktree changes at audit time included an existing modification to
  `docs/SUPABASE_AUTH_CONFIGURATION.md`, plus the local Android and legal draft
  directories in the parent worktree. They remain outside the website commit.

## Android source of truth

| Property | Verified value |
|---|---|
| Application ID | `com.cyvora.app` |
| Framework / language | Jetpack Compose, Material 3, Kotlin, MVVM |
| Minimum SDK | 26 (Android 8.0) |
| Target SDK | 36 |
| Compile SDK | 37 |
| Local debug build version | `1.0.0` / version code `1` |
| ABI packaged in the inspected debug APK | `arm64-v8a`, `armeabi-v7a`, `x86`, `x86_64` |
| Debug APK | Exists locally at `android/app/build/outputs/apk/debug/app-debug.apk`; not a verified public release |
| Runtime permissions | No runtime permission prompts; the merged APK includes Internet, network-state, wake-lock, boot-completed, and foreground-service permissions plus an app-scoped signature permission |
| Screenshots | No verified application screenshots or image assets were found |

The debug APK is build evidence only. Its local presence, debug signing, and
metadata do not establish that it is suitable for public distribution.

## Capability inventory

| Capability | Classification | Evidence and public-site limit |
|---|---|---|
| Account sign-in and session restore | Implemented; live Auth not tested | Supabase Auth is used from the Android app. No hosted account flow was tested. |
| Registration and email verification | Partially implemented / blocked | Signup code exists, but it is intentionally gated until final public Terms/Privacy HTTPS URLs and versions are configured. The local values remain blank. |
| Password recovery and PKCE callback | Implemented in source; hosted callback not verified | Android handles `cyvora://auth-callback`; Supabase Auth URL/template configuration is external. |
| MFA challenge | Implemented in source; live factor not tested | Existing verified factors can require a challenge. No real TOTP/SMS factor was exercised. |
| Quick Scan | Implemented in source; hosted behavior not verified | Android submits message text or a URL. Optional AI defaults off; URL reputation is requested for URL scans. |
| Scam analysis | Implemented in backend source; not a performance guarantee | Deterministic rules, local/community intelligence, URL/network checks, and optional configured providers exist in source. No real-world detection metrics or live provider guarantees were found. |
| Screenshot analysis | Backend action exists; not exposed in current Android scan UI | Do not advertise screenshot upload as an Android capability. |
| Full Scan | Implemented in source; not end-to-end/hosted verified | WorkManager tracks and polls queued jobs. The worker-to-function hosted path is not verified. |
| Scan history/results | Implemented in source; hosted authorization not verified | Android reads owner-scoped scan records and results. Backend supports 30/60/90-day scan-history retention with a 90-day default; deployed cleanup configuration must be checked. |
| Family features | Partially implemented; live boundaries not verified | Family creation, role-aware invite/accept/revoke/remove flows and consent exist in source. Invitation email is not configured; invite codes must be shared manually. Do not promise complete parental monitoring. |
| In-app security alerts | Implemented in source; alert generation/delivery not verified | Dashboard/list/mark-read flows exist. FCM push enrollment/delivery is explicitly not enabled in the Android app. |
| Profile and avatar | Implemented in source; hosted Storage not tested | Profile data and avatar upload/signed URL paths exist; private bucket policy enforcement is not live-verified. |
| Privacy preferences | Partially implemented | A subset of server-backed sharing preferences is exposed. Push-notification enrollment is not active. |
| Account deletion | Backend flow exists; Android user self-service not present in the inspected screens | Backend supports user deletion; the Laravel admin flow separately reviews deletion requests. Do not promise immediate deletion. |
| Notifications listener | Not implemented in current Android project | No listener service or sensitive notification permission is declared. Historical Flutter reports are not current Android evidence. |

## Backend, security, and privacy evidence

- Supabase project reference is in `supabase/config.toml`. Source defines
  `cyvora-api`, `family-invitations`, and `scam-intelligence`; all require JWT
  in the checked-in Supabase config. The worker uses server-side credentials.
- The source architecture uses Supabase Auth, Postgres, PostgREST/RLS, private
  Storage, Edge Functions, and a Node worker. The Laravel app is an admin
  client and is not the consumer website.
- The backend test report records a local replay of 39 migrations, 172 pgTAP
  assertions, 129 Node tests, and 30 Laravel tests. These are repository
  evidence, not proof of deployed policies or hosted runtime behavior.
- Security documentation records local RLS/grant and function checks, while
  repeatedly noting hosted Auth, Storage, worker, providers, and production
  settings are unverified. No certification or independent production
  assessment was found.
- Android session material is stored using app-private encrypted storage
  backed by Android Keystore. The app uses a private avatar bucket in source.
- Scan inputs may be sent to configured AI and URL-reputation providers.
  Deployed provider selection, region, retention terms, and live credentials
  were not inspected.
- The standalone website persists feedback and security reports in the shared
  Supabase PostgreSQL database through separate endpoints and restricted
  database functions. It does not reuse scam-report or incident APIs. There is
  no website-specific admin dashboard or identity integration; persistence
  requires operator configuration and application of the canonical Supabase
  migrations.
- Existing export and deletion requests create pending records; they do not
  themselves prove that an export was delivered or account data immediately
  deleted.

## Release, legal, and contact status

- The public `XueShadow/Cyvora` Releases page reported that there are no
  releases. Therefore no published stable APK or release asset is available.

| Requested release value | Verification result |
|---|---|
| Stable release status | No release is published on the public Cyvora Releases page |
| APK release asset | None |
| Application ID | Unavailable for a release; adjacent Android source config says `com.cyvora.app` |
| Version name/code | Unavailable for a release; source config says `1.0.0` / `1` |
| Minimum / target SDK | Unavailable for a release; source config says `26` / `36` |
| APK size | Unavailable; no release APK exists |
| SHA-256 | Unavailable; no release APK exists |
| Signing-certificate fingerprint | Unavailable; no release APK exists |

The local debug APK is not a public release and is not used as a fallback.
- The operator supplied “individual developer” and Philippines as draft
  context and historically proposed an individual privacy contact, but no public
  privacy, support, or security address is currently confirmed.
  Legal name/address, support contact, dedicated security contact, approved
  policy versions, and a public domain remain unconfirmed.
- Local policy drafts were created before this site task. They are explicitly
  drafts. No operator/controller identity, confirmed privacy/support/security
  contact, effective date, or approved policy version is verified. No policy
  has legal approval.
- Official NPC materials were reviewed for the Data Privacy Act/IRR and data
  subject rights. Philippine consumer/cybercrime/e-commerce law applicability,
  children's rules, and final legal wording require qualified review. No
  compliance claim should be made.

## Website implementation and verification

The website implementation in `website/` includes:

- Responsive Next.js App Router pages for the product overview, application,
  features, security, permissions, compatibility, specifications, releases,
  support, documentation, FAQ, feedback, and legal drafts.
- A TypeScript content registry, MDX help articles, accessible mobile
  navigation, site search, FAQ filtering, metadata, canonical URL handling,
  robots/sitemap behavior, and security response headers.
- A GitHub Releases reader that validates release and APK URLs, excludes
  drafts and prereleases from the stable card, and offers no download when the
  API is unavailable or no stable APK asset is verified.
- Separate Zod-validated persistent feedback and security-report routes with
  bounded streaming JSON bodies, same-origin checks, independent Upstash
  rate-limit buckets, a honeypot, strict category separation, and private
  SMTP destinations. A reference is returned only after the configured mail
  server accepts the recipient. No attachments or public issue/list exists.
- PostgreSQL persistence and public-submissions migrations are implemented
  behind `DATABASE_URL`; the five-migration count above reflects the earlier
  audit, before the role-reconciliation migration was added. There is no established admin identity or authorization
  bridge to the adjacent Laravel/Supabase systems. No admin dashboard,
  administrative status transitions, or administrative audit log was added.
- Feedback/security confirmation pages use session storage rather than
  reference-bearing URLs. Retry errors warn that an uncertain SMTP outcome may
  result in duplicate email.
- Website security response headers now include frame denial, MIME sniffing
  protection, referrer policy, permissions policy, COOP/CORP, and a cross-
  domain policy restriction. CSP and HSTS remain host/deployment work.
- `.github/workflows/ci.yml` runs dependency installation, typecheck, lint,
  unit/route tests, production build, and production-browser integration/E2E.
- `README.md` and `DEPLOYMENT.md` covering local setup, environment variables,
  publication gates, and production verification.

Verification performed after implementation:

| Check | Result |
|---|---|
| `npm run typecheck` | Passed |
| `npm run lint` | Passed |
| `npm test` | Passed: 55 tests across 10 files |
| `npm run build` | Passed; Next.js generated all static and dynamic routes |
| `npm run e2e` | Passed: 4 Playwright tests against the production server |
| Production route smoke check | Product, support, feedback, security-report, confirmation, and every legal draft route returned HTTP 200 |
| Legal publication labels | Browser test confirmed every legal route is labeled draft and has no approved version/effective date |
| Responsive browser check | No horizontal overflow at 390 px viewport on home, download, docs, FAQ, search, feedback |
| Browser interactions | Mobile navigation opened; search and FAQ filtering worked; mocked feedback/security acceptance reached distinct private confirmation pages |
| Feedback API behavior | Live production endpoints returned HTTP 503 without configured private delivery services; tests cover origin checks, strict schema/honeypot, streamed size cap, rate-limit failures, SMTP rejection, references, and separate security routing |
| Release verification | Public Cyvora Releases page reported no releases; no stable APK asset or release signing metadata exists |
| Publication metadata | With no configured origin, homepage and legal drafts are `noindex, nofollow`; robots disallows crawling and sitemap is empty |
| Security headers | E2E observed all configured response headers, including frame denial, MIME sniffing protection, referrer/permissions policy, COOP/CORP, and cross-domain policy restriction |

No production host, domain, SMTP account, Upstash instance, verified stable
release, release checksum/signing fingerprint, or legal approval has been
configured. The privacy and terms routes remain drafts. Entity/controller
identity, confirmed support/security contacts, data-retention periods, child
eligibility/guardian rules, policy effective dates, and approved policy
versioning remain publication blockers. Signup must stay gated until approved
HTTPS policy pages and their version identifiers are configured in Android.
See [DEPLOYMENT.md](./DEPLOYMENT.md) for the remaining operator-controlled
release gates and the public database/notification limitations.

The GitHub Actions workflow was added but has not yet been executed by GitHub.
The equivalent local typecheck, lint, test, production build, and Playwright
commands all passed. No live SMTP delivery, Upstash rate-limit call, production
proxy, or deployed header configuration was tested.
