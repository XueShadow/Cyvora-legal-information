# Production Deployment

Status: **Not deployed; operator action required**

## Host

Use a Node.js host compatible with Next.js 16 server route handlers.

```powershell
npm ci
npm run build
npm run start
```

## Render deployment

Render can use the repository [render.yaml](../render.yaml) blueprint:

1. Create a new Blueprint in Render and select this GitHub repository.
2. Set every secret marked `sync: false` in the web and cron services.
3. Use a dedicated Supabase login identity for `DATABASE_URL` and a separate
   dedicated login identity for `DATABASE_WORKER_URL`.
4. Set `NEXT_PUBLIC_SITE_URL` to the exact staging HTTPS origin.
5. Set `TRUSTED_PROXY=true` and verify `TRUSTED_PROXY_HOPS` for Render.
6. Configure SMTP; Gmail may receive notifications, but Gmail is not required
   to be the sender.
7. Deploy the web service, then verify `/api/health`.
8. Enable the notification cron after database-worker and SMTP configuration
   passes validation.
9. Add the custom domain only after HTTPS readiness; enable HSTS separately.

## Required external configuration

- Configure verified HTTPS DNS and canonical origin.
- Set `NEXT_PUBLIC_SITE_URL` to the exact HTTPS origin.
- Configure SMTP and `FEEDBACK_FROM_EMAIL`/`FEEDBACK_TO_EMAIL`.
- Configure a restricted, monitored `SECURITY_REPORT_TO_EMAIL`.
- Configure Upstash REST URL/token and test independent feedback/security limits.
- Set `TRUSTED_PROXY=true` only after the host proxy chain is verified.
- Set `TRUSTED_PROXY_HOPS` to the approved trusted-proxy hop count.
- Start `CSP_ENFORCE=false`, monitor report-only CSP, then enforce intentionally.
- Enable `HSTS_ENABLED=true` only after domain and HTTPS readiness.
- Configure GitHub repository/token access; never expose the token to the browser.
- Configure separate `DATABASE_URL` and `DATABASE_WORKER_URL` login identities.
- `DATABASE_WORKER_URL` is mandatory for the retry worker; `DATABASE_URL` is never
  used as a fallback.
- `DATABASE_WORKER_SSL=true` is mandatory for worker PostgreSQL connections.
- Provision both login identities outside source control and use only
  `cyvora_website_app_login`/`cyvora_website_worker_login` role inheritance.
- Set `DATABASE_SSL=true` and `DATABASE_WORKER_SSL=true` for verified TLS.
- Configure a scheduled notification worker and set
  `NOTIFICATION_WORKER_SCHEDULER=true` only after the scheduler is verified.
- Configure `NOTIFICATION_WORKER_HEARTBEAT_MAX_AGE_MINUTES` and verify the worker
  record is refreshed by each successful run.

## Monitoring and smoke tests

- Verify HTTPS, canonical redirects, robots/sitemap, and security headers.
- Test homepage, feedback, security report, confirmations, and legal drafts.
- Test missing SMTP/Redis fail closed.
- Verify cross-origin rejection and rate limiting.
- Verify no public submission list or public cache contains private data.
- Confirm CSP enforcement does not break Next.js scripts or forms.
- Do not enable HSTS preload/includeSubDomains until independently approved.

## Rollback

Rollback by redeploying the previous known-good commit. Disable
`CSP_ENFORCE` or `HSTS_ENABLED` through host configuration if the edge test
fails. Revoke exposed credentials and reissue from the secret manager.
