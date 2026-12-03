# Cyvora Website Repository Audit

Audit date: 2026-12-04
Repository baseline: `main` at `62074dd30616be8f0ccabce0269705b61130f4fd`

This report distinguishes source and local test evidence from hosted behavior.
No Supabase project, GitHub release setting, Android signing secret, or
production service was changed or inspected with credentials.

## Repository structure

- `android/`: untracked native Android project present in the worktree.
- `supabase/`: migrations, RLS/grants, three Edge Functions, worker, and tests.
- `laravel/`: separate server-rendered Super Admin panel; not a public user
  website.
- `docs/`: architecture, security, testing, auth, deployment, and readiness
  reports, some of which are explicitly historical.
- `.github/workflows/ci.yml`: backend, Edge Function type-check, Laravel, and
  disposable local database CI. No website or Android release deployment.
- No existing `website/` application, verified screenshot assets, public
  consumer domain, or website hosting configuration was present.
- Worktree changes at audit time included an existing modification to
  `docs/SUPABASE_AUTH_CONFIGURATION.md`, plus the local Android and legal draft
  directories. They are outside the website implementation scope.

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
- Feedback has no existing general-purpose endpoint, table, or user-facing
  workflow. The website must not reuse scam-report or incident APIs for
  general feedback.
- Existing export and deletion requests create pending records; they do not
  themselves prove that an export was delivered or account data immediately
  deleted.

## Release, legal, and contact status

- GitHub Releases API returned HTTP 403 from this environment and GitHub CLI
  is not authenticated. No stable APK release or APK release asset could be
  verified; the website must show a fail-closed/unavailable state when release
  metadata is inaccessible.
- No checksum or signing-certificate fingerprint for a public release was
  verified. The local debug APK must not be presented as a trusted release.
- The operator supplied “individual developer” and Philippines as draft
  context and provided `jimonsales71@gmail.com` as a proposed privacy contact.
  Legal name/address, support contact, dedicated security contact, approved
  policy versions, and a public domain remain unconfirmed.
- Local policy drafts were created before this site task. They are explicitly
  drafts. No public consumer website or host was verified, and no policy has
  legal approval.
- Official NPC materials were reviewed for the Data Privacy Act/IRR and data
  subject rights. Philippine consumer/cybercrime/e-commerce law applicability,
  children's rules, and final legal wording require qualified review. No
  compliance claim should be made.

## Website implementation sequence

1. Establish a strict TypeScript Next.js App Router project and design system.
2. Build the route inventory with evidence-based product, feature, support,
   documentation, security, permissions, specification, and draft legal
   content.
3. Add a server-side GitHub Releases reader that excludes drafts/prereleases
   from the stable APK card and fails closed on API errors or absent assets.
4. Build site-wide client search and accessible navigation/FAQ.
5. Add a validated feedback workflow without attachments or public feedback
   lists; require server-only mail and durable rate-limit configuration and
   report unconfigured services rather than claiming success.
6. Add metadata, sitemap/robots behavior, docs, and tests. Run lint, type
   checks, tests, production build, and browser route checks.
7. Leave deployment, production email/rate-limit secrets, final legal approval,
   and Android policy URL configuration to an explicitly authorized release
   step.
