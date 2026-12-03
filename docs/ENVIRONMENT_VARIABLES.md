# Environment Variables

## Public

- `NEXT_PUBLIC_SITE_URL`: canonical HTTPS origin.
- `NEXT_PUBLIC_PRIVACY_EMAIL`, `NEXT_PUBLIC_SUPPORT_EMAIL`,
  `NEXT_PUBLIC_SECURITY_EMAIL`: optional public contact values.

## Server-only

- `DATABASE_URL`: Neon/PostgreSQL connection string.
- `DATABASE_SSL`: set `true` for verified TLS.
- `DATABASE_WORKER_URL`: dedicated notification-worker login connection.
- `DATABASE_WORKER_SSL`: set `true` for verified worker TLS.
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`.
- `FEEDBACK_FROM_EMAIL`, `FEEDBACK_TO_EMAIL`, `SECURITY_REPORT_TO_EMAIL`.
- `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`.
- `GITHUB_REPOSITORY`, `GITHUB_API_TOKEN`.
- `TRUSTED_PROXY`, `TRUSTED_PROXY_HOPS`.
- `CSP_ENFORCE`, `HSTS_ENABLED`.

Never use a `NEXT_PUBLIC_` prefix for credentials or database URLs.
