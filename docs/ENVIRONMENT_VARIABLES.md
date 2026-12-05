# Environment Variables

The environment scan found the variables below in application code, scripts,
or platform integration. Values are never required in this document. Render
assigns `PORT`; do not set it manually.

| Variable | Required | Web Service | Cron Job | Purpose |
|---|---|---|---|---|
| `NODE_ENV` | Yes in deployed environments | Yes | Yes | Must be `production` whenever `DEPLOYMENT_ENV` is `production` or `staging`; local development/tests may use `development` or `test` without deployed markers. |
| `DEPLOYMENT_ENV` | Yes in deployed environments | Yes | Yes | Explicit `production` or `staging` identity; missing or contradictory values fail closed. |
| `NEXT_PUBLIC_SITE_URL` | Yes | Yes | No | Canonical HTTPS origin. |
| `DATABASE_URL` | Yes | Yes | No | PostgreSQL login must be `cyvora_app_login`. |
| `DATABASE_SSL` | Yes | Yes | No | Require verified PostgreSQL TLS (`true`). |
| `DATABASE_SSL_CA_CERT_PATH` | Yes | Yes | Yes | Absolute path to the Supabase root CA PEM; on Render use the uploaded Secret File path. |
| `DATABASE_WORKER_URL` | Yes | Yes | Yes | Separate `cyvora_worker_login`; no application-URL fallback. |
| `DATABASE_WORKER_SSL` | Yes | Yes | Yes | Require verified worker TLS (`true`). |
| `SMTP_HOST` | Production only | Yes | Yes | Provider SMTP hostname (copy from the provider's custom SMTP settings). |
| `SMTP_PORT` | Production only | Yes | Yes | Provider SMTP port, from 1 to 65535. |
| `SMTP_SECURE` | Production only | Yes | Yes | `true` for implicit TLS; `false` requires STARTTLS. |
| `SMTP_USER` | Production only | Yes | Yes | Provider SMTP username. |
| `SMTP_PASSWORD` | Production only, secret | Yes | Yes | Provider SMTP credential; store only in Render secrets. |
| `FEEDBACK_FROM_EMAIL` | Production only | Yes | Yes | Sender address authorized by the configured SMTP provider. |
| `FEEDBACK_TO_EMAIL` | Production only | Yes | Yes | Feedback recipient. |
| `SECURITY_REPORT_TO_EMAIL` | Production only | Yes | Yes | Restricted security-report recipient. |
| `UPSTASH_REDIS_REST_URL` | Yes | Yes | No | Upstash HTTPS REST endpoint. |
| `UPSTASH_REDIS_REST_TOKEN` | Yes, secret | Yes | No | Upstash token. |
| `TRUSTED_PROXY` | Yes | Yes | No | Whether a verified trusted proxy chain is used. |
| `TRUSTED_PROXY_HOPS` | Conditional | Yes | No | Explicit hop count required when proxy trust is enabled. |
| `NOTIFICATION_WORKER_SCHEDULER` | Yes | Yes | No | Start as `false`; change to `true` only after the staging Cron is scheduled and independently exercised. |
| `NOTIFICATION_WORKER_HEARTBEAT_MAX_AGE_MINUTES` | Yes | Yes | No | Freshness window for worker health. |
| `NOTIFICATION_WORKER_NON_DELIVERY` | Yes | No | Yes | Production must set `false`; staging sets `true` to record heartbeats without claiming or sending notifications. |
| `NOTIFICATION_WORKER_STAGE` | Yes | No | Yes | Must explicitly match the deployment stage (`production` or `staging`); missing or unknown stages fail closed. |
| `NOTIFICATION_WORKER_ALLOW_STAGING_DELIVERY` | Yes | Yes | Yes | Must be `false`; `true` never authorizes staging email or delivery. |
| `DATABASE_EXPECTED_HOST` | Staging only | Yes | No | Exact isolated staging PostgreSQL pooler hostname. |
| `DATABASE_EXPECTED_PROJECT_REF` | Staging only | Yes | No | Exact isolated staging project-ref suffix. |
| `DATABASE_EXPECTED_PORT` | Staging only | Yes | No | Must be `5432`. |
| `DATABASE_EXPECTED_DATABASE` | Staging only | Yes | No | Must be `postgres`. |
| `NOTIFICATION_WORKER_STAGING_DATABASE_HOST` | Staging only | No | Yes | Must exactly match the hostname in `DATABASE_WORKER_URL` before non-delivery mode can start. |
| `NOTIFICATION_WORKER_STAGING_DATABASE_PROJECT_REF` | Staging only | No | Yes | Must match the project-ref suffix in the worker pooler username and must not match the production project. |
| `GITHUB_REPOSITORY` | Optional | Yes | No | Release lookup repository; defaults to `XueShadow/Cyvora`. |
| `GITHUB_API_TOKEN` | Optional, secret | Yes | No | Optional server-side GitHub API token. |
| `NEXT_PUBLIC_PRIVACY_CONTACT_EMAIL` | Optional | Yes | No | Published privacy contact. |
| `NEXT_PUBLIC_SUPPORT_EMAIL` | Optional | Yes | No | Published support contact. |
| `NEXT_PUBLIC_SECURITY_EMAIL` | Optional | Yes | No | Published security contact. |
| `CSP_ENFORCE` | Optional | Yes | No | Enables enforcing CSP; keep false until browser-verified. |
| `HSTS_ENABLED` | Optional | Yes | No | Enables HSTS only after HTTPS is verified. |
| `PORT` | Render-managed | Yes | No | Render's assigned HTTP port. |

`NODE_ENV` is set by the hosting platform; `.env.example` leaves it blank for
local development. All private credentials must remain server-side and must
not use a `NEXT_PUBLIC_` name. `.env.example` contains no live values.

Production services use `main`; staging services use
`work/website-readiness-staging`. Staging must use isolated database and
Upstash resources and must not be configured with SMTP credentials or
recipients. The staging Cron blueprint receives only `DATABASE_WORKER_URL`,
is explicitly non-delivery, and must not receive SMTP credentials. The
staging Web blueprint contains no SMTP variables and its deployment checker
allows staged non-delivery to omit SMTP. Blueprint
`sync: false` entries require operator configuration and do not prove that the
values are isolated or present in Render.

For local development, create `.env.local` in the website project root from
`.env.example` and add the two distinct database URLs, `DATABASE_SSL=true`,
`DATABASE_WORKER_SSL=true`, and an absolute `DATABASE_SSL_CA_CERT_PATH`.
Next.js loads this file for the website automatically; the standalone worker
uses the same Next environment loader before reading `process.env`. The worker
loads local environment files only outside production and test modes. Render
continues to provide its variables directly through the service environment.
Keep `.env.local` out of source control and keep database values out of all
`NEXT_PUBLIC_` variables.

`GET /api/health` is the read-only worker health check. It verifies the
authenticated worker identity, TLS on the current PostgreSQL session, worker
function permissions, and the latest health function result. It never claims
notifications or sends mail. The current health function only returns recent
completed runs, so an empty result is `stale`/unknown rather than proof of a
specific running or never-started state. A staging non-delivery heartbeat is
reported as `non_delivery`, not as a successful notification-delivery run, and
cannot make overall readiness healthy.

For Supabase direct connections, use the exact database usernames
`cyvora_app_login` and `cyvora_worker_login`. For the Supabase session pooler,
use `cyvora_app_login.<project-ref>` and `cyvora_worker_login.<project-ref>`
respectively. The password must be URL-encoded; use the host, port, and database
shown by Supabase for the chosen connection type. Keep the two URLs distinct.
Set both TLS flags to `true`; the app and worker pools verify certificates
(`rejectUnauthorized: true`). A standard `sslmode=require` or `sslmode=verify-full`
query is accepted but removed before pool creation so it cannot override the
code-enforced TLS options. Insecure or unsupported TLS URL options, including
`sslmode=disable`, `sslmode=no-verify`, and `ssl=0`, are rejected.
Set `DATABASE_SSL_CA_CERT_PATH` to an absolute path for the PEM-encoded Supabase
root CA. Production requires this file and fails closed if it is missing,
unreadable, expired, malformed, or not a CA certificate. The connection uses
strict certificate-chain and hostname verification. In local non-production
development, the system CA store is used only when no custom path is supplied;
this fallback remains certificate-verified and is never enabled in production.
For Render, upload the CA PEM under **Secret Files** to both the Web Service
and Cron Job, and set this variable to `/etc/secrets/prod-ca-2021.crt` for each.
Do not commit the certificate or embed a developer's local path in a Blueprint.

Feedback rate limiting requires both valid Upstash REST settings and a
verified trusted-proxy configuration in production. Keep `TRUSTED_PROXY=false`
until the forwarding chain and hop count are verified; with this setting,
feedback and security-report submissions fail closed and readiness is not
ready. Once enabled, set `TRUSTED_PROXY_HOPS` only to a value established by
staging request evidence. `/api/health` reports Redis connectivity separately
from `feedbackRateLimit` configuration.

There is no CAPTCHA provider integration or CAPTCHA-related environment
variable in this application. Do not treat CAPTCHA as configured; the current
abuse control is the Upstash-backed per-channel sliding-window rate limiter.
