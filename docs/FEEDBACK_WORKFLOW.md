# Feedback Workflow

Every submission is validated, rate-limited, and persisted before success.
The public response includes `persisted` and the public reference. Email
outcomes are `accepted`, `failed`, `not_configured`, or `duplicate`.

SMTP success is not inbox-delivery or review confirmation. Reusing an
idempotency key prevents repeat database insertion. Operator notification retry
is available with `npm run retry:notifications`.
