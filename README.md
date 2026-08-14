# QiBook

> Appointment management system for a private Chinese medicine clinic in Israel.

QiBook is a privacy-first booking platform consisting of a patient mobile app, a
secure admin web interface for the practitioner, a backend API, and background
workers. The default user-facing language is **Hebrew with full RTL support**;
all code, identifiers, and documentation are in **English**.

> [!IMPORTANT]
> This repository is under active, phased development. Nothing here should be
> treated as legally, regulatory, security, or accessibility compliant. Those
> claims require professional review. See [SECURITY.md](SECURITY.md),
> [PRIVACY.md](PRIVACY.md), and [ACCESSIBILITY.md](ACCESSIBILITY.md).

## Current status — Phase 1: Foundation

Phase 1 establishes the technical foundation only:

- Monorepo (npm workspaces) with apps and shared packages.
- TypeScript, ESLint, Prettier, EditorConfig.
- Docker Compose for PostgreSQL and Redis.
- API skeleton (NestJS) with a health-check endpoint and OpenAPI generation.
- Basic RBAC scaffolding (roles, guard, decorators).
- Environment configuration via `.env.example`.
- CI workflow (lint, build, test).

Authentication, appointment logic, screens, notifications, calendar and
waiting-list features are delivered in later phases (see the plan below).

## Repository structure

```
/apps
  /api          NestJS REST API (health check + OpenAPI in Phase 1)
  /worker       Background job worker (scaffold in Phase 1)
  /admin-web    Next.js admin interface (placeholder in Phase 1)
  /mobile       Flutter patient app (placeholder in Phase 1)
/packages
  /shared-types Shared TypeScript types (roles, common contracts)
  /validation   Shared validation schemas (scaffold)
  /localization Locale files (he/en) (scaffold)
  /ui-tokens    Design tokens (scaffold, expanded in Phase 1.5)
  /config       Shared runtime configuration helpers
/infrastructure Dockerfiles and IaC
/docs           Project documentation and generated OpenAPI
```

## Prerequisites

- Node.js `>= 20` (see [.nvmrc](.nvmrc))
- npm `>= 10`
- Docker + Docker Compose (for PostgreSQL and Redis)

## Getting started (local)

```bash
# 1. Install dependencies (from the repository root)
npm install

# 2. Create your local environment file
cp .env.example .env

# 3. Start PostgreSQL and Redis
docker compose up -d postgres redis

# 4. Run the API in watch mode
npm run dev:api

# 5. Verify the health endpoint
curl http://localhost:3000/health
#   -> { "status": "ok", ... }

# API docs (Swagger UI):  http://localhost:3000/docs
```

### Useful scripts

| Command                     | Description                                  |
| --------------------------- | -------------------------------------------- |
| `npm run lint`              | Lint all workspaces                          |
| `npm run format`            | Format the repo with Prettier                |
| `npm run test`              | Run tests across workspaces                  |
| `npm run build`             | Build all workspaces                         |
| `npm run dev:api`           | Run the API in watch mode                    |
| `npm run openapi:generate`  | Generate the OpenAPI spec to `docs/openapi/` |

## Documentation

| File                                             | Purpose                                    |
| ------------------------------------------------ | ------------------------------------------ |
| [ARCHITECTURE.md](ARCHITECTURE.md)               | System architecture and boundaries         |
| [DECISIONS.md](DECISIONS.md)                     | Assumptions and architectural decisions    |
| [SECURITY.md](SECURITY.md)                       | Security requirements and controls         |
| [PRIVACY.md](PRIVACY.md)                         | Privacy principles and data handling       |
| [ACCESSIBILITY.md](ACCESSIBILITY.md)             | Accessibility goals and testing            |
| [THREAT_MODEL.md](THREAT_MODEL.md)               | Threat model (living document)             |
| [DATA_RETENTION.md](DATA_RETENTION.md)           | Retention policy placeholders              |
| [INCIDENT_RESPONSE.md](INCIDENT_RESPONSE.md)     | Incident response procedures               |
| [BACKUP_RESTORE.md](BACKUP_RESTORE.md)           | Backup and recovery procedures             |
| [API.md](API.md)                                 | REST API overview                          |
| [DEPLOYMENT.md](DEPLOYMENT.md)                   | Deployment notes                           |
| [TESTING.md](TESTING.md)                         | Testing strategy                           |
| [CONTRIBUTING.md](CONTRIBUTING.md)               | Contribution guidelines                    |

## Implementation plan

Phase 1 (this deliverable) → Phase 1.5 UX/UI design → Phase 2 Authentication →
Phase 3 Clinic configuration → Phase 4 Appointment engine → Phase 5 Patient app →
Phase 6 Admin interface → Phase 7 Notifications → Phase 8 Calendar integration →
Phase 9 Waiting list → Phase 10 Privacy & accessibility → Phase 11 Hardening.
