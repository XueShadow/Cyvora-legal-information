# Incident Response

Status: **Operator procedure**

## Activate

Use this procedure for exposed credentials, suspected vulnerability reports,
malicious submissions, mail-provider compromise, or unauthorized data access.

1. Restrict the affected mailbox, Redis instance, SMTP account, or host.
2. Preserve necessary audit evidence without copying secrets or report contents
   into public channels.
3. Revoke and rotate exposed credentials.
4. Notify authorized owners and, if legally required, affected data subjects or
   authorities through qualified review.
5. Determine affected data, access scope, and containment steps.
6. Apply remediation and verify that public services are no longer exposing data.
7. Review report retention and delete unauthorized copies according to policy.
8. Document the timeline and follow-up owner.

Do not publish sensitive vulnerability submissions or live exploit details.
