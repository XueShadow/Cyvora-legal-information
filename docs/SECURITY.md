# Website Security

The website uses strict schemas, origin and content-type checks, bounded
streamed bodies, independent rate limits, honeypot protection, SMTP recipient
acceptance, and separate feedback/security storage.

Forwarded-IP headers are trusted only after `TRUSTED_PROXY=true` and a bounded
hop count are configured. CSP starts report-only and HSTS is opt-in. CSP report
collection is disabled: no CSP reports are claimed to be persisted or monitored.
The nonce-based CSP requires dynamic rendering so every document's scripts use
the nonce on that request. `upgrade-insecure-requests` is included only when CSP
is enforced; browsers ignore it in report-only policies.

No public endpoint returns submission details or database IDs. Operator database,
SMTP, Redis, and GitHub credentials must remain server-side.
