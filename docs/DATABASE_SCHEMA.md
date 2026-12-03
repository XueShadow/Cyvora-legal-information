# Database Schema

Migrations:
- `supabase/migrations/20261203183328_public_website_submissions.sql`
- `supabase/migrations/202612040002_website_submission_privileges.sql`
- `supabase/migrations/202612040003_notification_terminal_and_worker_role.sql`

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

Use `DATABASE_URL` for the application and `DATABASE_WORKER_URL` for the worker.
The login shells remain NOLOGIN until the operator provisions credentials:

```sql
ALTER ROLE cyvora_website_app_login LOGIN;
ALTER ROLE cyvora_website_worker_login LOGIN;
```

Set passwords outside source control through the Supabase/hosting secret
manager. Never create or log the password in migrations or application code.
