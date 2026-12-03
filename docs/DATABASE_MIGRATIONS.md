# Database Migrations

Set `DATABASE_URL` and `DATABASE_SSL=true` for a Neon/PostgreSQL instance.
Review and approve the migration before applying it.

```powershell
npm run validate:migrations
psql "$env:DATABASE_URL" -f migrations/202612040001_public_submissions.sql
```

Do not apply migrations to production without explicit authorization. Back up
and verify staging before production.
