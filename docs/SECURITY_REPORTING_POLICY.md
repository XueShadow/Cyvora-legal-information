# Security Reporting Policy

Status: **Draft — not legally approved**

## Reporting contact

The public security contact must remain disabled until `NEXT_PUBLIC_SECURITY_EMAIL`
and `SECURITY_REPORT_TO_EMAIL` point to an actively monitored, authorized
mailbox.

## Receipt

Reports submitted through `/security/report` use `/api/security-report` and
are routed only to the separate security recipient. The website does not create
a GitHub issue, publish a public record, or accept file attachments.

## Authorized access

Access to the mailbox must be limited to explicitly authorized reviewers.
The mail provider must enforce MFA, least privilege, monitored access,
retention controls, and recovery procedures. A separate email address alone
does not make the channel private.

## Triage

The operator must verify the reporter's scope, reproduce the issue only where
authorized, classify impact, assign authorized internal owners, and coordinate
remediation. This repository makes no response-time or resolution promise.

## Vulnerability handling

Sensitive data must not be copied into public issues, logs, screenshots,
analytics, or public documentation. Secrets must be revoked when exposed.
The operator must define whether and how to publish a coordinated disclosure
after remediation.

## Retention and incident escalation

Retention, backup, deletion, and escalation procedures must be approved and
configured in the mail provider. Suspected compromise or active exploitation
must follow `docs/INCIDENT_RESPONSE.md`.

## Limitations

The persistence workflow is not a ticketing system, does not guarantee exactly
once delivery, and provides no public status tracking. The form may produce a
duplicate if an uncertain delivery attempt is retried.
