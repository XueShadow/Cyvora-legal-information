# Database Schema

Migrations:
- `supabase/migrations/20261203183328_public_website_submissions.sql`
- `supabase/migrations/202612040002_website_submission_privileges.sql`

- `website_feedback_submissions`: ordinary feedback and optional device/contact metadata.
- `website_security_reports`: separate private vulnerability reports.
- `website_submission_notifications`: notification state and bounded retry attempts.

Public references are separate from database UUID primary keys. Raw IP addresses
are not stored. Security notification emails contain no report description.
