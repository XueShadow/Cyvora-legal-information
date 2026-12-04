# Database Schema

Migrations:
- `supabase/migrations/20261203183328_public_website_submissions.sql`
- `supabase/migrations/202612040002_website_submission_privileges.sql`
- `supabase/migrations/202612040003_notification_terminal_and_worker_role.sql`
- `supabase/migrations/202612040004_worker_role_inheritance.sql`
- `supabase/migrations/202612040005_worker_observability.sql`
- `supabase/migrations/202612040006_reconcile_database_login_roles.sql`

- `website_feedback_submissions`: ordinary feedback and optional device/contact metadata.
- `website_security_reports`: separate private vulnerability reports.
- `website_submission_notifications`: notification state and bounded retry attempts.

Public references are separate from database UUID primary keys. Raw IP addresses
are not stored. Security notification emails contain no report description.

## Runtime role hierarchy

- `cyvora_website_runtime`: NOLOGIN privilege group for application
  persistence and notification status updates.
- `cyvora_website_app_login`: NOLOGIN shell inheriting the runtime group.
- `cyvora_website_notification_worker`: NOLOGIN group for notification
  claim/update, heartbeat, and read-only worker-health functions.
- `cyvora_website_worker_login`: NOLOGIN shell inheriting the worker group.
- `cyvora_app_login`: dedicated LOGIN identity inheriting only the app shell.
- `cyvora_worker_login`: dedicated LOGIN identity inheriting only the worker
  shell.

`DATABASE_URL` must authenticate as `cyvora_app_login` and
`DATABASE_WORKER_URL` as `cyvora_worker_login`. The app may execute only
feedback/security persistence and notification status updates. The worker may
claim/update notifications, record heartbeats, and read worker-health
telemetry, but cannot persist submissions. Neither identity has direct access
to the four private tables, including `website_worker_heartbeat`. Keep the
URLs separate and both PostgreSQL pools must verify TLS certificates. Never
use `postgres`, `supabase_admin`, or `service_role` as either identity.

The role configuration and login grants were exercised locally against an
ephemeral PostgreSQL 16 instance. This is local evidence only; it does not
verify the hosted Supabase catalog or credentials.
