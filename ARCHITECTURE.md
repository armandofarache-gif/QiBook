# Architecture

> Status: living document. Phase 1 establishes the foundation; sections marked
> _(planned)_ are implemented in later phases.

## 1. Overview

QiBook is a monorepo composed of four applications backed by shared packages and
managed infrastructure.

```mermaid
flowchart LR
  subgraph Clients
    Mobile["Patient app (Flutter)"]
    Admin["Admin web (Next.js)"]
  end

  subgraph Backend
    API["API (NestJS REST)"]
    Worker["Worker (job queue)"]
  end

  subgraph Data
    PG[("PostgreSQL")]
    Redis[("Redis")]
  end

  subgraph External["External providers (abstracted)"]
    WA["WhatsApp Business"]
    GCal["Google Calendar"]
    Push["FCM / APNs"]
    Mail["Email"]
  end

  Mobile -->|HTTPS/REST| API
  Admin -->|HTTPS/REST| API
  API --> PG
  API --> Redis
  Worker --> PG
  Worker --> Redis
  Worker -.-> WA
  Worker -.-> GCal
  Worker -.-> Push
  Worker -.-> Mail
  API -.-> External
```

## 2. Applications

| App         | Stack               | Responsibility                                        |
| ----------- | ------------------- | ----------------------------------------------------- |
| `api`       | NestJS + TypeScript | REST API, server-side authorization, OpenAPI          |
| `worker`    | Node + TypeScript   | Background jobs (reminders, retries, sync) _(planned)_ |
| `admin-web` | Next.js + TypeScript | Practitioner interface, RTL, accessibility _(planned)_ |
| `mobile`    | Flutter             | Patient app, RTL, localization _(planned)_             |

## 3. Shared packages

| Package        | Responsibility                                             |
| -------------- | ---------------------------------------------------------- |
| `shared-types` | Cross-app TypeScript contracts (roles, DTOs)               |
| `validation`   | Reusable validation schemas _(expanded later)_             |
| `localization` | `he` / `en` locale resources; no hardcoded user-facing text |
| `ui-tokens`    | Design tokens (Phase 1.5)                                  |
| `config`       | Environment loading and typed configuration helpers        |

## 4. Data layer

- **PostgreSQL** is the system of record. Time-range integrity (no
  double-booking) will use transactions, row-level locking, unique constraints
  and PostgreSQL exclusion constraints _(planned, Phase 4)_.
- **Redis** backs rate limiting, ephemeral OTP state, and the job queue
  _(wired in later phases)_.
- All timestamps are stored in **UTC** and displayed in `Asia/Jerusalem`.

## 5. Security & authorization

- Every backend endpoint performs **server-side authorization** (RBAC now, ABAC
  prepared for future sensitive features).
- No reliance on client-side checks or hidden UI.
- Secrets are referenced from a managed store; none are committed to source.

See [SECURITY.md](SECURITY.md) and [THREAT_MODEL.md](THREAT_MODEL.md).

## 6. Boundaries and abstractions

External providers (WhatsApp, Google Calendar, push, email, OTP, holidays) are
accessed through replaceable provider abstractions so implementations can be
swapped and failures isolated. A provider failure must never create or cancel an
appointment implicitly.

## 7. Environments

Separate `development`, `test`, `staging`, and `production`. Real patient data is
never used outside production; fictional seed data is provided _(planned)_.
