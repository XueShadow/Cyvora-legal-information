# Environment Variables

The environment scan found the variables below in application code, scripts,
or platform integration. Values are never required in this document. Render
assigns `PORT`; do not set it manually.

| Variable | Required | Web Service | Cron Job | Purpose |
|---|---|---|---|---|
| `NODE_ENV` | Platform-managed | Yes | Yes | Runtime mode. |
| `NEXT_PUBLIC_SITE_URL` | Yes | Yes | No | Canonical HTTPS origin. |
| `DATABASE_URL` | Yes | Yes | No | PostgreSQL login must be `cyvora_app_login`. |
| `DATABASE_SSL` | Yes | Yes | No | Require verified PostgreSQL TLS (`true`). |
| `DATABASE_WORKER_URL` | Yes | Yes | Yes | Separate `cyvora_worker_login`; no application-URL fallback. |
| `DATABASE_WORKER_SSL` | Yes | Yes | Yes | Require verified worker TLS (`true`). |
| `SMTP_HOST` | Yes | Yes | Yes | Provider SMTP hostname (copy from the provider's custom SMTP settings). |
| `SMTP_PORT` | Yes | Yes | Yes | Provider SMTP port, from 1 to 65535. |
| `SMTP_SECURE` | Yes | Yes | Yes | `true` for implicit TLS; `false` requires STARTTLS. |
| `SMTP_USER` | Yes | Yes | Yes | Provider SMTP username. |
| `SMTP_PASSWORD` | Yes, secret | Yes | Yes | Provider SMTP credential; store only in Render secrets. |
| `FEEDBACK_FROM_EMAIL` | Yes | Yes | Yes | Sender address authorized by the configured SMTP provider. |
| `FEEDBACK_TO_EMAIL` | Yes | Yes | Yes | Feedback recipient. |
| `SECURITY_REPORT_TO_EMAIL` | Yes | Yes | Yes | Restricted security-report recipient. |
| `UPSTASH_REDIS_REST_URL` | Yes | Yes | No | Upstash HTTPS REST endpoint. |
| `UPSTASH_REDIS_REST_TOKEN` | Yes, secret | Yes | No | Upstash token. |
| `TRUSTED_PROXY` | Yes | Yes | No | Whether a verified trusted proxy chain is used. |
| `TRUSTED_PROXY_HOPS` | Conditional | Yes | No | Explicit hop count required when proxy trust is enabled. |
| `NOTIFICATION_WORKER_SCHEDULER` | Yes | Yes | No | Start as `false`; change to `true` only after the staging Cron is scheduled and independently exercised. |
| `NOTIFICATION_WORKER_HEARTBEAT_MAX_AGE_MINUTES` | Yes | Yes | No | Freshness window for worker health. |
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
