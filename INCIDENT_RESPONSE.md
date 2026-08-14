# Incident Response

> Status: **placeholder** procedures (spec §24). Assign real owners and contacts
> before production. Do not automatically delete security evidence during an
> incident.

## Scope

Suspected data breach, unauthorized access, lost admin device, stolen
credentials, third-party provider incident, information sent to the wrong person,
unauthorized appointment changes, accidental deletion, and calendar/WhatsApp
integration compromise.

## Roles (to assign)

- **Incident lead** — coordinates response and communications.
- **Technical responder** — containment and investigation.
- **Privacy/legal contact** — assesses notification obligations.

## Response phases

1. **Detect & record** — capture time of detection and initial evidence.
2. **Contain** — terminate sessions, revoke tokens, suspend affected users or
   integrations as needed.
3. **Preserve evidence** — do not delete logs or artifacts.
4. **Eradicate & recover** — rotate secrets, restore from clean backups.
5. **Notify** — follow secure notification workflows and legal guidance.
6. **Review** — create an incident report and track response actions.

## Supported containment actions

Session termination, token revocation, user suspension, integration suspension,
evidence preservation, incident-report creation, and response-action tracking
(capabilities implemented across later phases).
