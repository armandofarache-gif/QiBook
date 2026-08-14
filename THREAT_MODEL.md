# Threat Model

> Status: living document, expanded each phase. Uses STRIDE as a lens. This is a
> starting point, not a completed assessment (spec §22, §24, §32.5).

## Assets

- Patient identity/contact data and appointment data.
- Consent and legal-acceptance records.
- Admin credentials and sessions.
- Integration credentials (WhatsApp, Google Calendar, push, email).
- Audit logs and security events.

## Trust boundaries

- Public clients (mobile, admin browser) ↔ API.
- API ↔ PostgreSQL / Redis.
- Backend ↔ external providers (all treated as untrusted; Zero Trust).
- Webhooks (inbound from providers) ↔ API.

## STRIDE summary (initial)

| Category                | Example threat                              | Mitigation (planned)                                  |
| ----------------------- | ------------------------------------------- | ----------------------------------------------------- |
| Spoofing                | OTP replay, forged webhooks                 | Short OTP TTL, replay/idempotency, signature checks   |
| Tampering               | Modifying appointments/audit logs           | Server-side authz, append-only audit, DB constraints  |
| Repudiation             | Denying an action                           | Correlation IDs, audit logging                        |
| Information disclosure   | IDOR to other patients' data                | RBAC + ownership checks, `403/404`, minimal responses |
| Denial of service       | OTP/booking floods                          | Rate limiting, backpressure on jobs                   |
| Elevation of privilege  | Patient reaching admin endpoints            | Role guards on every endpoint                         |

## Enumeration protection

Authentication must not reveal whether a phone number exists (uniform public
error messages).

## Provider-failure isolation

A WhatsApp/calendar/email failure must never create or cancel an appointment
implicitly; failures are retried and fall back to approved channels.

## Open items

- Complete data-flow diagrams per feature (Phases 2–9).
- Formal penetration test before production (Phase 11).
