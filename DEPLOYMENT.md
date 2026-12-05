# Deployment

The project is prepared for a controlled Render staging deployment through
[render.yaml](./render.yaml). No Render service, DNS, production credential, or
staging environment has been configured by this repository change.

## Local checks

```powershell
npm ci
npm run typecheck
npm run lint
npm run test
npm run build
npm run validate:migrations
npm run check:deployment
npm run e2e
```

`npm run check:deployment` validates required variable names and formats. It
does not connect to Supabase, the SMTP provider, Upstash, or Render, and it does not
establish that a service is live.

## Render

- Node Web Service: Node 22, `npm ci && npm run build`, `npm start`.
- Liveness check: `/api/health/live`; this does not depend on external services.
- Readiness report: `/api/health`; returns 503 until all required application
  and notification dependencies are ready.
- Notification processing: separate Render Cron Job, every five minutes, using
  `DATABASE_WORKER_URL` only.
- The production Cron Job must explicitly set
  `NOTIFICATION_WORKER_STAGE=production` and
  `NOTIFICATION_WORKER_NON_DELIVERY=false`; worker startup fails closed when
  its stage is missing or unrecognized and validates the production database
  fingerprint before delivery.
- Both connection strings must target the Cyvora Supabase PostgreSQL project.
  Use the dedicated `cyvora_app_login` identity for `DATABASE_URL` and the
  separate `cyvora_worker_login` identity for `DATABASE_WORKER_URL`; never use
  the NOLOGIN shell roles, `postgres`, `service_role`, or another privileged
  Supabase identity.
- Upload the Supabase root CA as a Render Secret File to both services and set
  `DATABASE_SSL_CA_CERT_PATH` to its absolute runtime path. Both PostgreSQL
  pools enforce CA-chain and hostname verification.
- The canonical website database migrations are in the Cyvora backend
  repository's [`supabase/migrations/`](https://github.com/XueShadow/Cyvora/tree/main/supabase/migrations)
  directory. This standalone website repository keeps mirrored copies for its
  own CI, and local validation checks that they match when both are available.
- Keep `TRUSTED_PROXY=false` until the actual Render forwarding chain is
  verified; rate-limited submission remains fail-closed while disabled.
- Set `NOTIFICATION_WORKER_SCHEDULER=true` only after the actual Cron Job has
  been created and exercised.

See [docs/RENDER_DEPLOYMENT.md](./docs/RENDER_DEPLOYMENT.md) for the complete
environment-variable matrix, Supabase/SMTP/Upstash setup, staging checklist,
and production approval gate.
