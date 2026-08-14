# Privacy

> Status: living document. **Not a legal document** and not a substitute for a
> lawyer-reviewed Privacy Policy (spec §21, §34).

## Data minimization

Collect only what is required to deliver the booking service. In the MVP we do
**not** collect device contacts, continuous/background location, photos,
microphone, medical information, advertising identifiers, or unnecessary device
identifiers.

The MVP explicitly does **not** store medical records or any sensitive health
information (see spec §3.2). Operational notes are strictly non-medical.

## What we process (MVP)

- Identity/contact: first name, last name, mobile phone, optional email.
- Preferences: language, communication and notification preferences.
- Booking data: appointments, waiting-list entries, statuses.
- Consent records and legal-document acceptances.
- Security/audit metadata (minimized, masked where possible).

## Transparency

The Privacy Policy (managed as a versioned legal document) must explain who
operates the system, what is collected and why, which providers receive data,
where it is stored and for how long, and how users exercise access, correction,
deletion, and consent withdrawal, plus whether processing occurs outside Israel.

## Data-subject rights

- **Export:** human-readable, secure, time-limited, reauthenticated, logged.
- **Deletion:** reauthenticate → explain scope → confirm → change status →
  delete/anonymize eligible data → log → confirm. Data required for legal,
  accounting, security, or dispute reasons is retained subject to legal review
  and not hard-deleted prematurely.

## Consent

Separate, non-preselected consents for Terms, Privacy Policy, WhatsApp service
messages, push, service email, and marketing. Each consent stores type,
document version, status, timestamp, source, and (when lawful) IP/user agent,
plus withdrawal date.
