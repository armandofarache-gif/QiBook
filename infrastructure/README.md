# Infrastructure

Infrastructure-as-Code and container definitions for QiBook.

## Contents (Phase 1)

- `docker/api.Dockerfile` — multi-stage image for the API.

## Planned (later phases)

- IaC for managed PostgreSQL, managed Redis, and object storage.
- Centralized logging, error monitoring, and uptime monitoring.
- Secret management wiring.

Hosting region/provider is intentionally **not** chosen yet; data-location and
provider considerations must be documented before selection (spec §29.5). See
[../DEPLOYMENT.md](../DEPLOYMENT.md).
