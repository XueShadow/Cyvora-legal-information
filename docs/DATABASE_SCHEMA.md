# Database Schema

Migration: `migrations/202612040001_public_submissions.sql`.

- `feedback_submissions`: ordinary feedback and optional device/contact metadata.
- `security_reports`: separate private vulnerability reports.
- `submission_notifications`: notification state and bounded retry attempts.

Public references are separate from database UUID primary keys. Raw IP addresses
are not stored. Security notification emails contain no report description.
