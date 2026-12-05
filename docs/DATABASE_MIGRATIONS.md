# Database Migrations

## Canonical local order

Apply the canonical migrations in filename/version order. The first six
entries are required by the current website:

1. `20261203183328_public_website_submissions.sql`
2. `202612040002_website_submission_privileges.sql`
3. `202612040003_notification_terminal_and_worker_role.sql`
4. `202612040004_worker_role_inheritance.sql`
5. `202612040005_worker_observability.sql`
6. `202612040006_reconcile_database_login_roles.sql`

Run local filename/order checks with `npm run validate:migrations`. CI executes
the SQL against PostgreSQL, replays the migrations, and tests separate
the exact application and worker `LOGIN` identities. The static check alone
is not proof that a remote database has these migrations.

An isolated PostgreSQL 16 run applied and replayed all six migrations,
simulated the reported `LOGIN`-enabled shell state, then verified the forward
correction, role topology, direct app/worker logins, function permission
matrix, private-table denials, function boundaries, and rollback cleanup.
This is local evidence only, not a fresh remote migration-ledger query or
hosted database verification.

## Remote migration state (read-only check, 2026-12-06)

The production ledger was queried read-only. The parent Cyvora repository
contains 45 canonical SQL migration files, this website repository contains
six website migration files, and the production ledger contains 41 rows.
Ledger names and versions do not prove that the remote SQL statements match
local files.

| Remote version | Recorded name | Local file |
|---|---|---|
| `20261203183328` | `202612040001_public_website_submissions` | `20261203183328_public_website_submissions.sql` |
| `20261203185623` | `202612040002_website_submission_privileges` | `202612040002_website_submission_privileges.sql` |
| `20261203192053` | `202612040003_notification_terminal_and_worker_role` | `202612040003_notification_terminal_and_worker_role.sql` |
| `20261203195504` | `202612040004_worker_role_inheritance` | `202612040004_worker_role_inheritance.sql` |
| `20261203201528` | `202612040005_worker_observability` | `202612040005_worker_observability.sql` |
| `20261203202105` | `202612040005_worker_observability` (duplicate name) | Same local migration as above |
| `20261204091134` | `202612040006_reconcile_database_login_roles` | `202612040006_reconcile_database_login_roles.sql` |

The only exact local website filename-prefix/remote-version match is
`20261203183328`. The other five website migration version prefixes differ
from their remote ledger versions. The first website migration also has a
different recorded name (`202612040001_public_website_submissions`) from its
local filename (`20261203183328_public_website_submissions`). The
`202612040005_worker_observability` name occurs twice remotely, at
`20261203201528` and `20261203202105`.

Five canonical backend migrations are present locally but absent by name from
the production ledger:

- `202612020007_database_security_audit_fixes`
- `202612020008_write_action_limits`
- `202612020009_admin_view_mfa_hardening`
- `202612030001_async_full_scan_jobs`
- `202612030002_harden_background_job_accounting`

These are ledger differences only. This check did not establish whether those
schema changes were applied outside the migration runner. The ledger contains
names and versions, not SQL statements; exact remote/local statement
equivalence therefore remains unverified. No migration, schema, role, or
ledger change was made.

The inspected Supabase CLI comparison treats remote versions absent from the
website-only local migration directory as `missing-local`; `db push` would
stop with `Remote migration versions not found in local migrations directory`
before the apply step. This behavior is visible in the CLI's
[migration comparison](https://github.com/supabase/cli/blob/1f1279f2a855c77a43b1673a371cb5a6f46278be/apps/cli/src/command-internal/migration-pending.ts)
and
[db push implementation](https://github.com/supabase/cli/blob/1f1279f2a855c77a43b1673a371cb5a6f46278be/apps/cli/src/command-internal/db-push-core.ts).
The website CI only replays migrations against disposable PostgreSQL and does
not push remotely.

Safe resolution: preserve the verified remote schema and all migration-history
rows, and do not run `db push`, `--include-all`, or migration repair from this
website-only repository. `--include-all` does not bypass the `missing-local`
failure. No production SQL or history edit is needed to preserve the currently
verified state. Any future CLI-managed push requires a reviewed, complete
history/source mapping and a successful staging rehearsal; do not create
placeholder migrations or alter production history to silence the mismatch.

The earlier migration-5 duplicate entries remain unchanged. Do not delete,
rewrite, repair, or rerun those entries or the new migration record to make
versions match.

The local migration `202612040002_website_submission_privileges.sql` is
recorded remotely under version `20261203185623`; the version mismatch alone
is not a reason to rerun or repair it.

## Canonical login identity hierarchy

Use these four `NOLOGIN` roles as privilege groups/shells and these two
separate `LOGIN` roles as connection identities:

- `cyvora_website_runtime`: only application persistence and notification
  status-update functions.
- `cyvora_website_app_login`: `NOLOGIN` shell inheriting `cyvora_website_runtime`.
- `cyvora_website_notification_worker`: notification claim/update, heartbeat,
  and read-only worker-health functions.
- `cyvora_website_worker_login`: `NOLOGIN` shell inheriting
  `cyvora_website_notification_worker`.
- `cyvora_app_login`: the application `LOGIN`, inheriting only
  `cyvora_website_app_login`.
- `cyvora_worker_login`: the worker `LOGIN`, inheriting only
  `cyvora_website_worker_login`.

The effective function matrix is:

| Identity | Allowed functions | Must not execute |
|---|---|---|
| `cyvora_app_login` | `cyvora_persist_feedback`, `cyvora_persist_security_report`, `cyvora_update_notification` | notification claim, heartbeat, worker-health |
| `cyvora_worker_login` | `cyvora_claim_notifications`, `cyvora_update_notification`, `cyvora_record_worker_heartbeat`, read-only `cyvora_get_worker_health` | feedback/security persistence |

Neither identity or privilege group receives direct access to
`website_feedback_submissions`, `website_security_reports`,
`website_submission_notifications`, or `website_worker_heartbeat`.
`DATABASE_URL` must authenticate as `cyvora_app_login`; the distinct
`DATABASE_WORKER_URL` must authenticate as `cyvora_worker_login`. Both pools
require TLS certificate verification.

## Current verification and deployment guardrails

The role-reconciliation migration is recorded remotely under version
`20261204091134`. Read-only role/function/table checks confirmed the current
role split and grants, but no production migration or ledger change is
authorized by those checks.

1. Keep both database URLs separate and use only the existing
   `cyvora_app_login` and `cyvora_worker_login` credentials through the
   approved secret store. Do not print connection strings, expose passwords,
   or rotate credentials as part of this verification.
2. Verify each staging connection without displaying its URL by running
   `SELECT current_user` and checking TLS for that connection. Require the
   expected identity and a verified TLS connection.
3. Use an isolated staging Supabase branch/project for migration rehearsals.
   Do not use production credentials or run `supabase db push` from this
   website-only repository while the local/remote history mismatch remains.
4. Do not use `supabase migration repair` or alter any production history
   entry to make the names or versions appear aligned. Any future resolution
   requires a reviewed, explicit migration-history plan and approval.
5. Before enabling application traffic, verify the Render runtime health,
   both actual database connections, Upstash connectivity, SMTP acceptance,
   and a synthetic notification-worker run.

### Read-only verification queries and expected results

Run these after the forward migration using an authorized administrative
connection. They do not modify data or role state.

```sql
SELECT rolname, rolcanlogin, rolinherit, rolsuper, rolcreatedb,
       rolcreaterole, rolreplication, rolbypassrls
FROM pg_roles
WHERE rolname IN (
  'cyvora_website_runtime', 'cyvora_website_app_login',
  'cyvora_website_notification_worker', 'cyvora_website_worker_login',
  'cyvora_app_login', 'cyvora_worker_login'
)
ORDER BY rolname;
```

Expected: six rows; only `cyvora_app_login` and `cyvora_worker_login` have
`rolcanlogin = true`; all six inherit and have every elevated flag false.

```sql
SELECT member_role.rolname AS member, granted_role.rolname AS granted_role
FROM pg_auth_members membership
JOIN pg_roles member_role ON member_role.oid = membership.member
JOIN pg_roles granted_role ON granted_role.oid = membership.roleid
WHERE (
  member_role.rolname IN (
  'cyvora_website_runtime', 'cyvora_website_app_login',
  'cyvora_website_notification_worker', 'cyvora_website_worker_login',
  'cyvora_app_login', 'cyvora_worker_login'
)
  OR granted_role.rolname IN (
    'cyvora_website_runtime', 'cyvora_website_app_login',
    'cyvora_website_notification_worker', 'cyvora_website_worker_login',
    'cyvora_app_login', 'cyvora_worker_login'
  )
)
  AND member_role.rolname <> 'postgres'
ORDER BY member, granted_role;
```

Expected: exactly four memberships:
`cyvora_app_login` → `cyvora_website_app_login` →
`cyvora_website_runtime`, and `cyvora_worker_login` →
`cyvora_website_worker_login` →
`cyvora_website_notification_worker`; no cross-memberships. This query omits
Supabase's `postgres` administrative memberships, if present; do not remove
those platform grants.

```sql
SELECT role_name,
       has_function_privilege(role_name, 'public.cyvora_persist_feedback(uuid,character varying,character varying,character varying,character varying,character varying,character varying,character varying,character varying,character varying,smallint)', 'EXECUTE') AS persist_feedback,
       has_function_privilege(role_name, 'public.cyvora_persist_security_report(uuid,character varying,character varying,character varying,character varying,character varying,character varying,character varying)', 'EXECUTE') AS persist_security,
       has_function_privilege(role_name, 'public.cyvora_update_notification(character varying,character varying,character varying)', 'EXECUTE') AS update_notification,
       has_function_privilege(role_name, 'public.cyvora_claim_notifications(integer)', 'EXECUTE') AS claim_notifications,
       has_function_privilege(role_name, 'public.cyvora_record_worker_heartbeat(timestamp with time zone,timestamp with time zone,character varying)', 'EXECUTE') AS record_heartbeat,
       has_function_privilege(role_name, 'public.cyvora_get_worker_health(integer)', 'EXECUTE') AS read_worker_health
FROM (VALUES ('cyvora_app_login'::name), ('cyvora_worker_login'::name)) AS roles(role_name)
ORDER BY role_name;
```

Expected app row: `true, true, true, false, false, false`. Expected worker row:
`false, false, true, true, true, true`.

```sql
SELECT role_name, table_name,
       has_any_column_privilege(role_name, table_name, 'SELECT')
         OR has_any_column_privilege(role_name, table_name, 'INSERT')
         OR has_any_column_privilege(role_name, table_name, 'UPDATE')
         OR has_any_column_privilege(role_name, table_name, 'REFERENCES')
         OR has_table_privilege(role_name, table_name, 'DELETE')
         OR has_table_privilege(role_name, table_name, 'TRUNCATE')
         OR has_table_privilege(role_name, table_name, 'TRIGGER') AS has_direct_access
FROM (VALUES ('cyvora_app_login'::name), ('cyvora_worker_login'::name)) AS roles(role_name)
CROSS JOIN (VALUES
  ('public.website_feedback_submissions'),
  ('public.website_security_reports'),
  ('public.website_submission_notifications'),
  ('public.website_worker_heartbeat')
) AS private_tables(table_name)
ORDER BY role_name, table_name;
```

Expected: eight rows, each with `has_direct_access = false`. Also verify
`DATABASE_URL` and `DATABASE_WORKER_URL` connect over TLS as their respective
identities; do not print either connection string.

## Non-destructive workflow

1. Obtain a current remote migration-ledger and schema/function/grant snapshot.
2. Compare the snapshot with the six local migrations and the last-reported
   duplicate entry above.
3. Back up or confirm recovery coverage before any change.
4. Run a supported dry run and review the exact SQL and permissions impact.
5. Stop for explicit approval before modifying production migration state.
6. Never use migration repair to conceal missing SQL or delete either duplicate
   ledger record just to make names match.

Do not run a production migration from this repository without the explicit
approval checkpoint.
