# Website Security

The website uses strict schemas, origin and content-type checks, bounded
streamed bodies, independent rate limits, honeypot protection, SMTP recipient
acceptance, and separate feedback/security storage.

Forwarded-IP headers are trusted only after `TRUSTED_PROXY=true` and a bounded
hop count are configured. CSP starts report-only and HSTS is opt-in. CSP report
collection is disabled: no CSP reports are claimed to be persisted or monitored.

No public endpoint returns submission details or database IDs. Operator database,
SMTP, Redis, and GitHub credentials must remain server-side.
