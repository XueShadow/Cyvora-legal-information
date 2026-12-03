# Staging Checklist

## Render setup

- Create the `cyvora-public-website` web service from `render.yaml`.
- Create the `cyvora-notification-worker` cron service from the same blueprint.
- Do not use `postgres`, `supabase_admin`, or `service_role` identities.
- Verify both database role logins inherit only their dedicated app/worker roles.

## External setup

- Set `NEXT_PUBLIC_SITE_URL` to the exact staging HTTPS origin.
- Set dedicated `DATABASE_URL` and `DATABASE_WORKER_URL` login connections.
- Set `DATABASE_SSL=true` and `DATABASE_WORKER_SSL=true`.
- Set SMTP host, port, secure mode, credentials, sender, feedback recipient,
  and security recipient. The feedback/security recipients may be Gmail
  addresses; Gmail is not required as the sender.
- Set Upstash URL/token and configure the staging trusted proxy.
- Set `NOTIFICATION_WORKER_SCHEDULER=true` and a heartbeat max age.
- Keep legal pages as drafts until qualified review and approval.

## Workflows

1. Submit synthetic feedback and verify exactly one persisted record.
2. Verify a separate synthetic security report and notification record.
3. Verify feedback/security recipient routing and that security emails contain
   no report description.
4. Repeat a submission with the same idempotency key and verify no duplicate.
5. Temporarily reject SMTP and verify persistence remains successful.
6. Restore SMTP and run the retry worker.
7. Trigger a missing recipient and verify a safe failed state.
8. Exhaust retries and verify `terminal_failure`.
9. Start two concurrent retry workers and verify SKIP LOCKED prevents duplicates.
10. Verify `/api/health` transitions for database, Redis, SMTP, worker, scheduler,
   heartbeat, and terminal-failure states.
11. Verify CSP, HSTS, canonical redirects, and trusted proxy/IP behavior.
12. Do not use real personal or vulnerability information in staging tests.
