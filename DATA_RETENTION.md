# Data Retention

> Status: **placeholder**. Concrete retention periods require legal review before
> launch (spec §21, §23). Values below are configurable defaults to be confirmed.

## Principles

- Retain personal data only as long as necessary to deliver the service or to
  meet legal, accounting, security, fraud-prevention, or dispute obligations.
- Prefer anonymization over deletion where records must be retained for
  integrity (e.g. historical appointment counts).

## Categories (to confirm)

| Data category               | Default retention (placeholder) | Notes                                   |
| --------------------------- | ------------------------------- | --------------------------------------- |
| Account / contact data      | Until deletion request + review | Some fields may be retained/anonymized  |
| Appointment records         | Retained (anonymized on delete) | Needed for operational history          |
| Consent records             | Retained per legal requirement  | Proof of consent                        |
| Audit / security logs       | Time-boxed, then archived       | Not editable by regular users           |
| OTP / ephemeral auth state  | Minutes (see `OTP_EXPIRATION`)  | Never logged                            |
| Notification metadata       | Short retention                 | Avoid storing message content           |
| Data export artifacts       | Time-limited, then purged       | Secure delivery only                    |

## Deletion vs. anonymization

Deletion requests change account status and delete/anonymize eligible data.
Records needed for legal/accounting/security reasons are not hard-deleted
prematurely; the retained set and duration must be defined with counsel.
