# Database Migrations

Set `DATABASE_URL` and `DATABASE_SSL=true` for a Neon/PostgreSQL instance.
Review and approve the migration before applying it.

For the supplied Supabase project, use the database connection string from
Project Settings > Database, entered only in server-side secret storage:

```text
postgresql://postgres:<DATABASE_PASSWORD>@db.srpbpmbnfqkpaqijycqw.supabase.co:5432/postgres
```

Do not put the password or full connection string in source control or
`NEXT_PUBLIC_` variables.

```powershell
npm run validate:migrations
psql "$env:DATABASE_URL" -f migrations/202612040001_public_website_submissions.sql
```

Do not apply migrations to production without explicit authorization. Back up
and verify staging before production.
