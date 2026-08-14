# Decisions & Assumptions

This document records architectural decisions (ADRs) and assumptions made while
business details are pending. When a requirement is unclear, we choose the option
that provides stronger privacy protection and avoid collecting unnecessary data.

Format: each entry has a status, context, decision, and consequences.

---

## ADR-0001 — Monorepo with npm workspaces

- **Status:** Accepted (Phase 1)
- **Context:** The spec mandates a monorepo containing `apps/*` and `packages/*`.
- **Decision:** Use **npm workspaces** for the JS/TS apps and packages. Flutter
  (`apps/mobile`) lives in the same repo but is managed by its own toolchain and
  excluded from JS tooling.
- **Consequences:** Simple, no extra package-manager dependency. If build
  performance becomes a concern we may revisit (e.g. pnpm/turbo).

## ADR-0002 — Backend framework: NestJS

- **Status:** Accepted (Phase 1)
- **Context:** Spec §29.3 recommends NestJS + TypeScript.
- **Decision:** Use NestJS. No documented deviation.
- **Consequences:** Opinionated modular structure, first-class DI, Swagger
  integration for OpenAPI.

## ADR-0003 — ORM / database access: Prisma + PostgreSQL

- **Status:** Accepted (Phase 3)
- **Context:** The spec requires PostgreSQL **exclusion constraints** for time
  ranges, which are not fully modeled by every ORM.
- **Decision:** Use **Prisma** for standard modeling and migrations, and author
  **raw SQL migrations** for exclusion constraints and other advanced Postgres
  features (Phase 4 appointments). Phase 3 lands the domain schema
  (`apps/api/prisma/schema.prisma`) and the initial migration. Conventions:
  instant timestamps are UTC `DateTime`; wall-clock times of day are `"HH:mm"`
  strings; calendar-only dates use `@db.Date`. User roles are modeled as a
  `user_roles` join table.
- **Consequences:** Keeps day-to-day DX high while not sacrificing DB-level
  integrity guarantees. `@prisma/client` is generated during install/build.

## ADR-0004 — OpenAPI generated from code

- **Status:** Accepted (Phase 1)
- **Context:** Spec requires an OpenAPI specification.
- **Decision:** Generate OpenAPI from NestJS Swagger decorators; emit a static
  `docs/openapi/openapi.json` via a script. Swagger UI is served at `/docs` in
  non-production environments.
- **Consequences:** Spec stays in sync with code; a committed artifact supports
  review and client generation.

## ADR-0005 — ESLint flat config + Prettier

- **Status:** Accepted (Phase 1)
- **Decision:** ESLint 9 flat config with `typescript-eslint`; Prettier for
  formatting, disabled-conflicts via `eslint-config-prettier`.

## ADR-0006 — Timezone handling

- **Status:** Accepted (Phase 1)
- **Decision:** Store all timestamps in UTC; present in `Asia/Jerusalem`.
  DST transitions must be handled and tested (Phase 4).

## ADR-0007 — Secrets referenced, never embedded

- **Status:** Accepted (Phase 1)
- **Decision:** Environment variables ending in `_REFERENCE` point to a managed
  secret store, not raw secrets. `.env.example` contains no secrets.

## ADR-0008 — Opaque, server-side session tokens (not JWT for sessions)

- **Status:** Accepted (Phase 2)
- **Context:** Spec §5.4 requires session expiration, per-device/session
  management, immediate "terminate all sessions", and new-device alerts.
- **Decision:** Issue **opaque** 256-bit random session tokens, stored server-side
  hashed with SHA-256 (only the hash is persisted; the raw token is returned once).
  Validation is a hashed lookup. This gives **instant revocation** and full
  session/device inventory, which stateless JWTs cannot provide without extra
  machinery. The reserved `JWT_*` variables remain available for future stateless
  service-to-service tokens.
- **Consequences:** Every authenticated request performs a session lookup (cheap
  in-memory now; indexed table in Phase 3). Revocation and device management are
  first-class. No client-side token introspection.

## ADR-0009 — In-memory repository adapters until Phase 3

- **Status:** Superseded by ADR-0011 (Phase 3)
- **Context:** Persistence (schema, migrations, Prisma decision per ADR-0003) is
  scheduled for Phase 3, but Phase 2 needs to store users, credentials, OTP
  challenges, devices, and sessions.
- **Decision:** Define repository **ports** (interfaces + DI tokens) and provide
  **in-memory adapters** behind them. Services depend only on the interfaces, so
  Phase 3 swaps in database-backed adapters with no service changes.
- **Consequences:** Phase 3 delivered Prisma-backed adapters for these ports; the
  in-memory adapters are retained for tests (see ADR-0011).

## ADR-0010 — Password hashing and MFA via Node's standard `crypto`

- **Status:** Accepted (Phase 2)
- **Context:** Admin credentials need a memory-hard password KDF and mandatory
  MFA, without introducing native build steps or new runtime dependencies.
- **Decision:** Use **scrypt** (memory-hard, in Node core) for password hashing,
  encoding cost parameters in the stored hash so they can be raised over time;
  this satisfies the "Argon2id or equivalent" control. Use **RFC 6238 TOTP**
  (HMAC-SHA1) for MFA, compatible with standard authenticator apps. OTP codes and
  session tokens use `crypto.randomInt`/`randomBytes`.
- **Consequences:** Zero new runtime dependencies. If a hardware-backed Argon2id
  is later required, the encoded hash format allows a transparent migration.

## ADR-0011 — Runtime-selectable persistence driver

- **Status:** Accepted (Phase 3)
- **Context:** Runtime needs Prisma/Postgres, but unit tests, e2e tests, and
  OpenAPI generation must run without a live database.
- **Decision:** A `@Global` `PersistenceModule.forRoot()` binds every repository
  port (auth + clinic) to either **in-memory** or **Prisma** adapters, chosen by
  the `PERSISTENCE_DRIVER` env var (`prisma` default at runtime; `memory` forced
  by tests and the OpenAPI generator). `PrismaService` (and thus a DB connection)
  is only provided when the driver is `prisma`. `AuditLogService` remains
  in-memory in Phase 3 (audit-log persistence deferred).
- **Consequences:** Tests and spec generation are fully DB-free and fast; a single
  env var flips the whole app between drivers. Prisma adapters are type-checked at
  build time and exercised against a real database by the operator.

---

## ADR-0012 — Appointment overlap protection and idempotency

- **Status:** Accepted (Phase 4)
- **Context:** Concurrent booking requests must never produce overlapping
  appointments for the same practitioner (spec §8.4), and clients that retry a
  booking/reschedule/cancel must not create duplicates (spec §27).
- **Decision:** Each appointment stores a **blocking window** (`block_start_at`,
  `block_end_at`) = the treatment window extended by its buffers. Overlap is
  prevented on two layers: (1) the application books atomically, honoring the
  slot's `max_concurrent`; (2) the database enforces a `btree_gist` **exclusion
  constraint** rejecting overlapping active appointments per practitioner. The
  constraint assumes `max_concurrent = 1` (the clinic default); higher
  concurrency relies on the application check and requires adapting the
  constraint. Idempotency is provided by an interceptor keyed on
  `(Idempotency-Key, user, method, path)`: repeats replay the stored response,
  and a reused key with a different body is rejected (HTTP 409).
- **Consequences:** Double bookings are impossible even under races; retries are
  safe. Appointments are never hard-deleted — cancellation is a status change
  preserving history. Raising `max_concurrent` above 1 is a deliberate, migration-
  gated change.

---

## ADR-0013 — Consents as an append-only log

- **Status:** Accepted (Phase 5)
- **Context:** The clinic must record separate, non-preselected consents (Terms,
  Privacy Policy, WhatsApp service messages, push, service email, marketing),
  each capturing type, document version, status, timestamp, source, and — when
  lawful — IP/user agent, plus withdrawal (PRIVACY.md, spec §21). Consent state
  must be auditable over time.
- **Decision:** Consents are stored in an **append-only** `consents` table. Each
  grant or withdrawal is a new immutable row; the **current state** for a
  `(user, type)` pair is the most recent row, defaulting to `withdrawn` when no
  row exists. Nothing is pre-selected — every consent is an explicit, individual
  action recorded with its request `source`, `ip`, and `user_agent`. Profile
  identity/contact/preference fields remain on the `users` record; supplying the
  required identity fields promotes a `pending_profile` account to `active`.
  Legal-document management (versioned document bodies) is deferred; the client
  supplies a `documentVersion` string on grant.
- **Consequences:** Full consent history is retained for audit and data-subject
  requests without mutation. Deriving current state requires reading the latest
  row per type. Withdrawal never deletes prior grants. Document-version integrity
  depends on the caller until a document registry is introduced.

---

## ADR-0014 — Data-subject rights: reauthenticated export and anonymizing deletion

- **Status:** Accepted (Phase 5)
- **Context:** Patients must be able to export their data and delete their
  account (spec §21, PRIVACY.md). Exports must be human-readable, reauthenticated,
  and logged; deletion must reauthenticate, explain scope, confirm, change status,
  delete/anonymize eligible data, and log — while retaining data required for
  legal/accounting/dispute reasons.
- **Decision:** Both actions are gated by a **step-up reauthentication**: a fresh
  one-time code verified via `OtpService.reauthenticate`, which validates and
  consumes an OTP challenge (same brute-force protections as login) **without**
  issuing a new session. `POST /me/export` returns a minimized projection
  (profile, consents + history, appointments, devices, sessions) that **omits all
  secrets** (token/code hashes). Deletion is a preview + confirm pair: `GET
  /me/deletion` explains scope with no side effects; `POST /me/deletion`
  reauthenticates, then **anonymizes** identity (clears name/email, nulls the
  phone to free it for future re-registration), sets `status = disabled` with
  `deletion_requested_at`/`deleted_at`, and revokes all sessions. Appointments and
  consent history are **retained** as accounting/legal records under the now-
  anonymized id. Every action is written to the audit log.
- **Consequences:** No hard delete — retention obligations are met while PII is
  removed. Deletion is irreversible and logs the actor out immediately (sessions
  revoked). A downloadable, time-limited export artifact and asynchronous deletion
  workflows (e.g. grace period) are deferred; the current export is delivered
  inline over the authenticated, reauthenticated request.

---

## ADR-0015 — Waiting list: broadcast slot offers via an in-process event bus

- **Status:** Accepted (Phase 5)
- **Context:** Patients want to be notified when an earlier slot opens up (spec
  §13). Cancellations free slots; the freed slot should be offered to interested
  patients, and whoever confirms first should get it. The producer of the freed
  slot (the appointment engine) must stay decoupled from the consumer (waiting
  list) to avoid a circular module dependency, and external notification channels
  (WhatsApp/push) are not yet built.
- **Decision:** A waiting-list entry captures treatment, an optional practitioner,
  a date range, and optional preferred days/time windows (empty = "any"). On
  `AppointmentsService.cancel`, the engine publishes a fire-and-forget
  `appointment.slot_freed` event on a minimal in-house `EventBus` (global, no
  external dependency). `WaitingListMatchingService` subscribes and, for the exact
  vacated slot, creates **pending offers** for every matching active entry
  (matching is evaluated in the clinic timezone). Offers are broadcast
  ("first to confirm wins") and expire after `OFFER_TTL_MINUTES` (30, per the
  wireframe). Accepting an offer books the appointment with `source =
  waiting_list`, marks the entry `fulfilled`, and expires sibling offers for the
  same slot; if booking conflicts, the offer is expired. The dependency is
  one-directional (`WaitingListModule → AppointmentsModule`); the event bus breaks
  the reverse edge.
- **Consequences:** This MVP offers only the exact vacated slot to same-treatment
  waiters — it does not recompute full availability. Slots freed by both
  cancellation and reschedule are advertised. Offer expiration runs in a
  background worker (`@qibook/api` `src/worker.ts`, `npm run start:worker`) that
  boots the app context and calls `expireStaleOffers` on an interval; a
  distributed, queue-backed worker remains future work. External notification
  delivery arrives with the messaging phase. The TTL is a constant today and
  could later move to clinic settings.

---

## ADR-0016 — Legal documents: versioned, Hebrew-default, consent-linked

- **Status:** Accepted (Phase 5)
- **Context:** The clinic must present terms of service and a privacy policy, keep
  a history of what each patient agreed to, and update the text over time (spec
  §21). The product is Hebrew-first for an Israeli clinic, but should allow other
  locales later. Consents already record an optional `documentVersion`, but until
  now nothing produced that version.
- **Decision:** A `LegalDocument` is uniquely identified by `(type, locale,
  version)` where `type ∈ {terms, privacy_policy}` and `locale` defaults to `he`.
  Documents move through `draft → published → archived`. Publishing a draft sets
  `publishedAt`/`effectiveAt` and archives the previously published document for
  the same `(type, locale)`, so exactly one version is "current" per pair. Patient
  reads (`GET /legal/documents`, `/legal/documents/:type`) are **public** so the
  onboarding flow can display terms before authentication; a requested locale
  falls back to Hebrew when it has no published version. `ConsentService` depends
  on `LegalService` (one-directional: `ProfileModule → LegalModule`) and, when a
  `terms`/`privacy_policy` consent is granted without an explicit version, stamps
  the current published version in the user's language onto the consent record.
- **Consequences:** Consent history now faithfully reflects the exact text agreed
  to. Bodies are stored as markdown text; rich HTML/PDF rendering and multi-locale
  authoring workflows remain future work. Effective-dating exists in the model but
  is not yet enforced (a published document is immediately current).

---

## ADR-0017 — Notifications: consent-gated outbox dispatched by the worker

- **Status:** Accepted (Phase 7)
- **Context:** Patients should receive booking confirmations, cancellation and
  reschedule notices, and waiting-list slot offers over WhatsApp/push/email (spec
  §26). Real providers are not yet integrated, consents for each channel are
  explicit (ADR-0013), and a messaging failure must never create, cancel, or
  otherwise affect an appointment (THREAT_MODEL §safety).
- **Decision:** The appointment engine and waiting-list matcher publish
  fire-and-forget domain events (`appointment.booked` — confirmed bookings only —
  `appointment.cancelled`, `appointment.rescheduled`, `waiting_list.offer_created`)
  on the in-house `EventBus`. A `NotificationDispatcher` subscribes and calls
  `NotificationService.enqueue`, which resolves the recipient per channel
  (WhatsApp→phone, email→email, push→none until a device-token store exists),
  checks the matching consent, and writes one outbox row per channel: `pending`
  when consented, `skipped` (with `consent_not_granted`) otherwise. The background
  worker calls `dispatchPending` on an interval; delivery goes through a
  `NotificationChannel` port whose only implementation today is a log driver.
  Failures are recorded per row (`failed` + error) and never thrown. Messages are
  localized (Hebrew default) from simple templates.
- **Consequences:** Producers stay fully decoupled from delivery — the event bus
  is the only edge, so no messaging outage can reach the appointment engine. The
  outbox gives at-least-once delivery semantics, retry visibility, and an audit
  trail. Real provider adapters replace the channel factory in
  `NotificationsModule` without touching callers. Deferred: device-token storage
  and push delivery, time-based reminders (24h before), delivery-receipt webhooks,
  per-clinic template management, and a distributed/queue-backed dispatcher.

---

## Open assumptions (to confirm with the clinic)

1. Single practitioner in the MVP; the schema still models `practitioners` to
   allow future growth.
2. Single default location; multi-location is supported by the model but the UI
   may hide location selection when only one exists.
3. Default maximum concurrent appointments = 1.
4. Hosting region/provider is **not** yet chosen; data-location considerations
   must be documented before selection (spec §29.5).
5. Payment and minors support are out of MVP scope but must not be architecturally
   blocked.
