# Deployment

> Status: **placeholder** (spec §29.5). Hosting region/provider is intentionally
> **not** chosen yet; data-location and provider considerations must be
> documented before selection.

## Targets

- Container-based deployment for `api` and `worker`.
- Managed PostgreSQL and managed Redis.
- Object storage for future files.
- Centralized logging, error monitoring, and uptime monitoring (spec §31).

## Local

See [README.md](README.md#getting-started-local). `docker compose` runs
PostgreSQL and Redis; the API runs on the host in watch mode, or as a container
via the `full` compose profile.

## Build artifacts

- API image: [infrastructure/docker/api.Dockerfile](infrastructure/docker/api.Dockerfile).
- CI builds, lints, and tests on every push/PR
  ([.github/workflows/ci.yml](.github/workflows/ci.yml)).

## Environments

`development`, `test`, `staging`, `production` are isolated. Secrets come from a
managed store (values referenced via `*_REFERENCE`). No real patient data is used
outside production.

## Pre-production checklist (later)

Security review, performance testing, backup restore test, penetration test,
incident-response drill, and production-readiness review (spec §38, Phase 11).
