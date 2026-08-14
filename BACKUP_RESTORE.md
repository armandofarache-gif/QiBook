# Backup & Restore

> Status: **placeholder** (spec §23). Objectives and procedures below are
> configurable and must be validated with real infrastructure and restore tests
> before launch.

## Objectives (to confirm)

- **RPO (Recovery Point Objective):** _TBD_ (e.g. ≤ 15 minutes).
- **RTO (Recovery Time Objective):** _TBD_ (e.g. ≤ 2 hours).
- **Retention:** multiple versions; period _TBD_.

## Requirements

- Automatic **encrypted** backups of PostgreSQL.
- Multiple backup versions stored in a **separate failure domain**.
- Periodic **restore tests** with documented results.
- Access to backups is restricted and audited.

## Procedure (outline)

1. Backups run on a schedule via managed infrastructure _(later phase)_.
2. Verify backup health as part of monitoring (spec §31).
3. To restore: provision a clean target, decrypt, restore the chosen version,
   run integrity checks, and record the restore result.

## Local development

The local `docker compose` PostgreSQL volume is **not** a backup. Do not rely on
it for durability; it may be reset at any time.
