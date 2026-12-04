# Database Schema

Migrations:
- `supabase/migrations/20261203183328_public_website_submissions.sql`
- `supabase/migrations/202612040002_website_submission_privileges.sql`
- `supabase/migrations/202612040003_notification_terminal_and_worker_role.sql`
- `supabase/migrations/202612040004_worker_role_inheritance.sql`
- `supabase/migrations/202612040005_worker_observability.sql`

- `website_feedback_submissions`: ordinary feedback and optional device/contact metadata.
- `website_security_reports`: separate private vulnerability reports.
- `website_submission_notifications`: notification state and bounded retry attempts.

Public references are separate from database UUID primary keys. Raw IP addresses
are not stored. Security notification emails contain no report description.

## Runtime role hierarchy

- `cyvora_website_runtime`: NOLOGIN, no direct table privileges, executes
  feedback/security persistence and notification update functions.
- `cyvora_website_app_login`: NOLOGIN shell that inherits runtime privileges;
  operator provisions the login credential separately.
- `cyvora_website_notification_worker`: NOLOGIN, executes claim/update functions
  only and has no persistence function grant.
- `cyvora_website_worker_login`: NOLOGIN shell that inherits worker privileges;
  operator provisions the worker login credential separately.

Provision separate LOGIN identities that inherit only the respective NOLOGIN
shell; keep the two URLs separate. The application login must not inherit the
worker group, and the worker login must not inherit the application group.
Both require TLS with certificate verification. Do not make the privilege
shells themselves LOGIN roles or use `postgres`, `supabase_admin`, or
`service_role` as the application identities.

The role configuration and login grants were exercised locally against an
ephemeral PostgreSQL 16 instance using separate application and worker LOGIN
roles. This is local evidence only; it does not verify the hosted Supabase
catalog or credentials.
