# Database Schema

Migration: `migrations/202612040001_public_website_submissions.sql`.

- `website_feedback_submissions`: ordinary feedback and optional device/contact metadata.
- `website_security_reports`: separate private vulnerability reports.
- `website_submission_notifications`: notification state and bounded retry attempts.

Public references are separate from database UUID primary keys. Raw IP addresses
are not stored. Security notification emails contain no report description.
