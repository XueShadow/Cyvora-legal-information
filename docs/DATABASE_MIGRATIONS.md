# Database Migrations

## Canonical local order

Apply the canonical migrations in filename/version order. The first five
entries are required by the current website:

1. `20261203183328_public_website_submissions.sql`
2. `202612040002_website_submission_privileges.sql`
3. `202612040003_notification_terminal_and_worker_role.sql`
4. `202612040004_worker_role_inheritance.sql`
5. `202612040005_worker_observability.sql`

Run local filename/order checks with `npm run validate:migrations`. CI executes
the SQL against PostgreSQL, replays the migrations, and tests separate
application and worker `LOGIN` identities. The static check alone is not proof
that a remote database has these migrations.

Local verification during this work applied and replayed all five files
against an isolated PostgreSQL 16 container. Separate temporary application
and worker `LOGIN` identities passed function-permission and direct-table
denial checks; `anon` and `authenticated` could not read private security
reports. This is local evidence only, not a fresh remote migration-ledger
query or hosted database verification.

## Last reported Supabase ledger state

The last available recorded remote observation lists:

| Remote version | Recorded name | Local file |
|---|---|---|
| `20261203183328` | `202612040001_public_website_submissions` | `20261203183328_public_website_submissions.sql` |
| `20261203185623` | `202612040002_website_submission_privileges` | `202612040002_website_submission_privileges.sql` |
| `20261203192053` | `202612040003_notification_terminal_and_worker_role` | `202612040003_notification_terminal_and_worker_role.sql` |
| `20261203195504` | `202612040004_worker_role_inheritance` | `202612040004_worker_role_inheritance.sql` |
| `20261203201528` | `202612040005_worker_observability` | `202612040005_worker_observability.sql` |
| `20261203202105` | `202612040005_worker_observability` (duplicate name) | Same local migration as above |

This audit could not query Supabase: the Supabase CLI and remote database
credentials were not available. Treat the table above as a last-reported
state, not a fresh remote verification. Local PostgreSQL verification does
not verify the hosted ledger. The migration SQL was not changed or applied
remotely during this task.

The local migration `202612040002_website_submission_privileges.sql` is
recorded remotely under version `20261203185623`; the version mismatch alone
is not a reason to rerun or repair it. The duplicate migration-5 name must not
be deleted, repaired, or rerun without current ledger/schema inspection,
backup confirmation, a supported dry run, and explicit approval.

## Login identity hierarchy

The migrations define non-login privilege groups:

- `cyvora_website_runtime` holds the narrowly scoped application functions.
- `cyvora_website_app_login` inherits the runtime group.
- `cyvora_website_notification_worker` holds notification claim/update and
  heartbeat functions.
- `cyvora_website_worker_login` inherits the worker group.

The migration-defined `*_login` roles are `NOLOGIN` shells; they are not
connection credentials. If usable login identities are absent, provision
separate low-privilege login roles only after reviewing the live role catalog.
The intended membership shape is:

```sql
CREATE ROLE cyvora_app_login
  LOGIN INHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
GRANT cyvora_website_app_login TO cyvora_app_login;

CREATE ROLE cyvora_worker_login
  LOGIN INHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
GRANT cyvora_website_worker_login TO cyvora_worker_login;
```

Provision generated passwords outside migration files and store them only in
Render's secret manager. Do not copy passwords into commands, source, chat, or
documentation. Verify both logins over TLS before deployment. The app must not
inherit worker claims; the worker must not inherit submission persistence.

## Non-destructive workflow

1. Obtain a current remote migration-ledger and schema/function/grant snapshot.
2. Compare the snapshot with the five local migrations and the last-reported
   duplicate entry above.
3. Back up or confirm recovery coverage before any change.
4. Run a supported dry run and review the exact SQL and permissions impact.
5. Stop for explicit approval before modifying production migration state.
6. Never use migration repair to conceal missing SQL or delete either duplicate
   ledger record just to make names match.

Do not run a production migration from this repository without the explicit
approval checkpoint.
