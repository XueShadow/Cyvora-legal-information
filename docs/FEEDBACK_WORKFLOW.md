# Feedback Workflow

Every submission is origin-validated, rate-limited, and schema-validated.
Missing email configuration, database configuration, or rate-limit service
rejects the request before persistence; no success confirmation is shown.
After prerequisites are present, the submission is persisted before mail is
attempted. The public response includes a reference only after persistence.
Email outcomes are `accepted`, `failed`, or `duplicate`.

SMTP success is not inbox-delivery or review confirmation. Transient SMTP
failures after persistence remain retryable. Reusing an idempotency key prevents
repeat database insertion. Operator notification retry is available with
`npm run retry:notifications`.
