# Environment Variables

The environment scan found the variables below in application code, scripts,
or platform integration. Values are never required in this document. Render
assigns `PORT`; do not set it manually.

| Variable | Required | Web Service | Cron Job | Purpose |
|---|---|---|---|---|
| `NODE_ENV` | Platform-managed | Yes | Yes | Runtime mode. |
| `NEXT_PUBLIC_SITE_URL` | Yes | Yes | No | Canonical HTTPS origin. |
| `DATABASE_URL` | Yes | Yes | No | Application PostgreSQL login. |
| `DATABASE_SSL` | Yes | Yes | No | Require verified PostgreSQL TLS (`true`). |
| `DATABASE_WORKER_URL` | Yes | Yes | Yes | Separate worker PostgreSQL login; no application-URL fallback. |
| `DATABASE_WORKER_SSL` | Yes | Yes | Yes | Require verified worker TLS (`true`). |
| `SMTP_HOST` | Yes | Yes | Yes | Resend SMTP endpoint. |
| `SMTP_PORT` | Yes | Yes | Yes | Resend TLS port (`465`). |
| `SMTP_SECURE` | Yes | Yes | Yes | SMTP TLS mode (`true`). |
| `SMTP_USER` | Yes | Yes | Yes | Resend SMTP user (`resend`). |
| `SMTP_PASSWORD` | Yes, secret | Yes | Yes | Resend credential. |
| `FEEDBACK_FROM_EMAIL` | Yes | Yes | Yes | Sender at a verified Resend domain. |
| `FEEDBACK_TO_EMAIL` | Yes | Yes | Yes | Feedback recipient. |
| `SECURITY_REPORT_TO_EMAIL` | Yes | Yes | Yes | Restricted security-report recipient. |
| `UPSTASH_REDIS_REST_URL` | Yes | Yes | No | Upstash HTTPS REST endpoint. |
| `UPSTASH_REDIS_REST_TOKEN` | Yes, secret | Yes | No | Upstash token. |
| `TRUSTED_PROXY` | Yes | Yes | No | Whether a verified trusted proxy chain is used. |
| `TRUSTED_PROXY_HOPS` | Conditional | Yes | No | Explicit hop count required when proxy trust is enabled. |
| `NOTIFICATION_WORKER_SCHEDULER` | Yes | Yes | No | Operator assertion after Cron creation; not proof of execution. |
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
