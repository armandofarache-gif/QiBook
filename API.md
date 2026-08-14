# API

> Status: Phases 1–5 expose health/readiness, authentication, clinic
> configuration, the appointment engine (availability, booking, rescheduling,
> cancellation), patient profile & consents, and data-subject rights (export &
> deletion). The remaining REST surface (spec §26) is implemented across later
> phases. The authoritative contract is the generated OpenAPI document.

## Conventions

- Base URL: `API_BASE_URL` (default `http://localhost:3000`).
- All endpoints (except health) require authentication and perform **server-side
  authorization** (added from Phase 2).
- Timestamps are UTC (ISO 8601); presentation uses `Asia/Jerusalem`.
- Mutating booking endpoints require **idempotency keys** (Phase 4).

## OpenAPI

- Interactive docs (non-production): `GET /docs` (Swagger UI).
- Generated artifact: [docs/openapi/openapi.json](docs/openapi/openapi.json),
  produced via `npm run openapi:generate`.

## Available now

### Health (Phase 1)

| Method | Path       | Auth | Description                              |
| ------ | ---------- | ---- | ---------------------------------------- |
| GET    | `/health`  | none | Liveness/readiness summary               |
| GET    | `/health/live`  | none | Liveness probe                      |
| GET    | `/health/ready` | none | Readiness probe                     |

### Authentication (Phase 2)

Patient OTP, admin password + TOTP MFA, and session/device management. Sessions
are opaque bearer tokens (`Authorization: Bearer <token>`); see
[SECURITY.md](SECURITY.md) and ADR-0008.

| Method | Path                       | Auth        | Description                                             |
| ------ | -------------------------- | ----------- | ------------------------------------------------------- |
| POST   | `/auth/otp/request`        | none        | Request a one-time code for a patient phone number      |
| POST   | `/auth/otp/verify`         | none        | Verify the code and issue a patient session             |
| POST   | `/auth/admin/login`        | none        | Admin password step; returns an MFA challenge           |
| POST   | `/auth/admin/mfa/enroll`   | challenge   | Enroll an authenticator during first login              |
| POST   | `/auth/admin/mfa/verify`   | challenge   | Verify TOTP and issue an admin session                  |
| GET    | `/auth/me`                 | session     | Current user and session                                |
| GET    | `/auth/sessions`           | session     | List active sessions                                    |
| DELETE | `/auth/sessions/{id}`      | session     | Revoke a specific session                               |
| POST   | `/auth/sessions/revoke-all`| session     | Revoke all other sessions                               |
| GET    | `/auth/devices`            | session     | List known devices                                      |
| DELETE | `/auth/devices/{id}`       | session     | Revoke a device and its sessions                        |
| DELETE | `/auth/session`            | session     | Log out the current session                             |

OTP request/verify responses are uniform to avoid phone-existence enumeration.
Rate limiting applies to OTP request/verify and admin login (HTTP 429 on
exhaustion).

### Clinic configuration (Phase 3)

Public read endpoints expose the bookable catalogue and clinic profile; all
`/admin/*` routes require the `admin` role. Persistence is Prisma/Postgres at
runtime (ADR-0011).

| Method | Path                                                        | Auth   | Description                              |
| ------ | ----------------------------------------------------------- | ------ | ---------------------------------------- |
| GET    | `/treatment-types`                                          | none   | Active, online-bookable treatments       |
| GET    | `/locations`                                                | none   | Active clinic locations                  |
| GET    | `/practitioners`                                            | none   | Active practitioners                     |
| GET    | `/holidays`                                                 | none   | Holiday calendar (with effective behavior)|
| GET    | `/clinic-settings`                                          | none   | Clinic profile (singleton)               |
| GET/POST/PATCH/DELETE | `/admin/treatment-types[/{id}]`                  | admin  | Treatment catalogue CRUD (soft delete)   |
| GET/POST/PATCH | `/admin/locations[/{id}]`                              | admin  | Location management                      |
| GET/POST/PATCH | `/admin/practitioners[/{id}]`                          | admin  | Practitioner management                  |
| GET/POST/PATCH/DELETE | `/admin/practitioners/{id}/availability-rules[/{ruleId}]` | admin | Weekly working hours + breaks   |
| GET/POST/DELETE | `/admin/practitioners/{id}/availability-exceptions[/{exId}]` | admin | Per-date open/closed exceptions |
| GET/POST/PATCH/DELETE | `/admin/practitioners/{id}/blocked-periods[/{bpId}]` | admin | Vacations, sick days, blocks     |
| GET    | `/admin/holidays`                                           | admin  | Holidays with configured behavior        |
| PUT    | `/admin/holidays/{id}/behavior`                            | admin  | Set per-holiday clinic behavior          |
| GET/PATCH | `/admin/clinic-settings`                                 | admin  | Clinic profile management                |

### Appointment engine (Phase 4)

Availability is computed from working hours, exceptions, holidays, blocked
periods, and existing appointments (spec §10). Overlap is prevented atomically at
booking time and, at the database level, by a `btree_gist` exclusion constraint
(ADR-0012). Mutating patient routes accept an `Idempotency-Key` header and replay
the stored response on retry (spec §27).

| Method | Path                                          | Auth    | Description                                   |
| ------ | --------------------------------------------- | ------- | --------------------------------------------- |
| GET    | `/availability`                               | session | Bookable slots grouped by date                |
| GET    | `/availability/dates`                         | session | Dates with at least one open slot             |
| POST   | `/appointments`                               | session | Book an appointment (idempotent)              |
| GET    | `/appointments`                               | session | The caller's appointments                     |
| GET    | `/appointments/{id}`                          | session | A single owned appointment                    |
| POST   | `/appointments/{id}/reschedule`               | session | Reschedule (idempotent)                       |
| POST   | `/appointments/{id}/cancel`                   | session | Cancel (idempotent; flags late cancellation)  |
| POST   | `/admin/appointments`                         | admin   | Book on behalf of a patient                   |
| GET    | `/admin/appointments[/active]`                | admin   | List/filter appointments                      |
| GET    | `/admin/appointments/{id}`                    | admin   | Appointment detail                            |
| POST   | `/admin/appointments/{id}/reschedule`         | admin   | Reschedule                                    |
| POST   | `/admin/appointments/{id}/cancel`             | admin   | Cancel                                        |
| POST   | `/admin/appointments/{id}/approve`            | admin   | Approve a pending request                     |
| POST   | `/admin/appointments/{id}/complete`           | admin   | Mark completed                                |
| POST   | `/admin/appointments/{id}/no-show`            | admin   | Mark no-show                                  |
| POST   | `/admin/appointments/{id}/confirm-attendance` | admin   | Record attendance confirmation                |

### Patient profile & consents (Phase 5)

Patients manage their own identity, contact, and preference fields, plus a set
of explicit, individually-recorded consents (spec §21). Consents form an
append-only log — the current state per type is the most recent record, and a
withdrawal is a new record rather than a mutation (ADR-0013). Supplying the
required identity fields promotes a `pending_profile` account to `active`.

| Method | Path                   | Auth    | Description                                        |
| ------ | ---------------------- | ------- | ------------------------------------------------- |
| GET    | `/me`                  | session | Current profile (identity, contact, status)       |
| PATCH  | `/me`                  | session | Update name/email/language; may activate account  |
| GET    | `/me/consents`         | session | Current state of every consent type               |
| POST   | `/me/consents`         | session | Record a single consent grant or withdrawal       |
| GET    | `/me/consents/history` | session | Full append-only consent history (most recent)    |

### Data-subject rights (Phase 5)

Patients can export their data and delete their account (spec §21, PRIVACY.md).
Both sensitive actions require a **step-up reauthentication**: request a fresh
one-time code via `POST /auth/otp/request`, then supply it as `code`. Exports omit
secrets (no token/code hashes). Deletion anonymizes identity and revokes all
sessions while retaining records the clinic must keep for legal/accounting/dispute
reasons (ADR-0014).

| Method | Path           | Auth    | Description                                          |
| ------ | -------------- | ------- | ---------------------------------------------------- |
| POST   | `/me/export`   | session | Reauthenticate and return a human-readable export    |
| GET    | `/me/deletion` | session | Explain what account deletion will affect            |
| POST   | `/me/deletion` | session | Reauthenticate and delete/anonymize the account      |

### Waiting list (Phase 5)

Patients register interest in a treatment for a date range, optionally narrowed
by preferred practitioner, days of week, and time-of-day windows (spec §13). When
an appointment is cancelled the freed slot is broadcast as a time-boxed **offer**
to every matching active entry ("first to confirm wins"; offers expire after 30
minutes). Accepting an offer books the appointment (`source: waiting_list`) and
expires the sibling offers for that slot (ADR-0015).

| Method | Path                                | Auth    | Description                                    |
| ------ | ----------------------------------- | ------- | ---------------------------------------------- |
| POST   | `/waiting-list`                     | session | Join the waiting list                          |
| GET    | `/waiting-list`                     | session | List the caller's waiting-list entries         |
| DELETE | `/waiting-list/:id`                 | session | Leave (cancel) an entry                        |
| GET    | `/waiting-list/offers`              | session | List the caller's pending slot offers          |
| POST   | `/waiting-list/offers/:id/accept`   | session | Accept an offer and book the appointment       |
| POST   | `/waiting-list/offers/:id/decline`  | session | Decline an offer                               |
| GET    | `/admin/waiting-list`               | admin   | View active waiting-list entries               |

### Legal documents (Phase 5)

Versioned, localized terms of service and privacy policy (spec §21). Hebrew
(`he`) is the default locale; a request for another locale falls back to Hebrew
when no localized version is published. Each document has a lifecycle of
`draft → published → archived`; publishing a new version archives the previously
published one for the same `(type, locale)`. Patient reads are **public** so the
onboarding flow can show terms before login. When a patient grants a `terms` or
`privacy_policy` consent without an explicit version, the current published
version (in their language) is stamped on the consent record (ADR-0016).

| Method | Path                                | Auth   | Description                                     |
| ------ | ----------------------------------- | ------ | ----------------------------------------------- |
| GET    | `/legal/documents`                  | public | Current published documents (`?locale=he`)      |
| GET    | `/legal/documents/:type`            | public | Current published document for a type           |
| GET    | `/admin/legal/documents`            | admin  | List all versions (`?type=&locale=`)            |
| GET    | `/admin/legal/documents/:id`        | admin  | Fetch a single document                         |
| POST   | `/admin/legal/documents`            | admin  | Create a draft                                  |
| POST   | `/admin/legal/documents/:id/publish`| admin  | Publish a draft (archives the previous version) |

### Notifications (Phase 7)

Transactional messages (booking confirmation, cancellation, reschedule,
waiting-list offer) are produced from domain events and written to an outbox,
then delivered by the background worker (spec §26). Each message fans out to
every channel the patient can be reached on (WhatsApp via phone, email), gated
by the matching consent (`whatsapp_service`, `service_email`, `push`); a channel
without consent is recorded as `skipped`. Delivery uses placeholder log drivers
today — real WhatsApp/FCM/APNs/email adapters swap in without touching callers,
and a delivery failure can never affect the appointment (ADR-0017). Push is
modeled but not yet delivered (no device-token store). Time-based reminders are
deferred.

| Method | Path                          | Auth  | Description                          |
| ------ | ----------------------------- | ----- | ------------------------------------- |
| GET    | `/admin/notifications`        | admin | List the outbox (`?userId=&channel=&type=&status=`) |
| GET    | `/admin/notifications/:id`    | admin | Fetch a single notification           |

## Planned surface (reference, later phases)

Legal documents and webhooks
(`/webhooks/whatsapp|calendar|email`). See spec §26 for the full list. Every
webhook will include signature verification, replay protection, idempotency, and
safe failure behavior.
