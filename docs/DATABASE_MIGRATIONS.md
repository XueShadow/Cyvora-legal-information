# Database Migrations

Set `DATABASE_URL` and `DATABASE_SSL=true` for a Neon/PostgreSQL instance.
Review and approve the migration before applying it.

For the supplied Supabase project, use a separate login credential provisioned
for `cyvora_website_app_login` or `cyvora_website_worker_login`, entered only
in server-side secret storage:

```text
postgresql://<APP_LOGIN_NAME>:<DATABASE_PASSWORD>@db.srpbpmbnfqkpaqijycqw.supabase.co:5432/postgres
```

Do not put the password or full connection string in source control or
`NEXT_PUBLIC_` variables.

## Migration reconciliation

Remote migration ledger versions:
- `20261203183328` — name `202612040001_public_website_submissions`
- `20261203185623` — name `202612040002_website_submission_privileges`

The local migration originally named `202612040002_website_submission_privileges.sql`
corresponds to the remote ledger version `20261203185623`. It is not a second
copy of the migration and must not be repaired or rerun solely to alter history.

Canonical local files:
- `supabase/migrations/20261203183328_public_website_submissions.sql`
- `supabase/migrations/202612040002_website_submission_privileges.sql`
- `supabase/migrations/202612040003_notification_terminal_and_worker_role.sql`
- `supabase/migrations/202612040004_worker_role_inheritance.sql`

Apply the third file once, after approval. It adds terminal notification state
and a separate NOLOGIN notification-worker role. It does not create a login
identity or password.

Remote verification: the third migration is recorded at ledger version
`20261203192053`. Rollback-only synthetic persistence, duplicate, and terminal
failure checks passed without leaving test rows.

The fourth migration changes only role inheritance and grants; it is pending
remote approval and should not be applied until the exact project is verified
and a backup/recovery check is complete.

Remote reconciliation status:
- Ledger version `20261203195504` records migration
  `202612040004_worker_role_inheritance`.
- This migration is applied and verified; all application/worker shell roles
  are NOLOGIN, INHERIT, NOSUPERUSER, NOBYPASSRLS.

```powershell
npm run validate:migrations
psql "$env:DATABASE_URL" -f supabase/migrations/20261203183328_public_website_submissions.sql
```

Do not apply migrations to production without explicit authorization. Back up
and verify staging before production.
