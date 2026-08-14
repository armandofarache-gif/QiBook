# Testing

> Status: Phase 1 sets up the test framework and initial API tests. Coverage
> grows with each feature phase (spec §32).

## Frameworks

- **API / worker / packages:** Jest (via `ts-jest`).
- **Admin web:** Jest + Testing Library _(added with the app)_.
- **Mobile:** Flutter unit/widget/integration tests _(added with the app)_.
- **E2E:** Playwright for web flows _(later phase)_.

## Test types (target coverage)

- **Unit:** availability calculations, appointment overlaps, buffer times,
  cancellation policy, authorization, OTP expiration, holiday calculations,
  waiting-list matching, reminder scheduling, consent logic, timezone/DST.
- **Integration:** booking, concurrent double-booking, reschedule, cancel,
  full-day cancel, provider failures, duplicate webhooks, cross-patient access,
  permission changes, deletion, export, expired offers, revoked consent.
- **E2E:** the twelve flows in spec §32.3.
- **Accessibility:** spec §32.4.
- **Security:** SAST, dependency/secret/container scanning, DAST, authorization
  and rate-limit tests, webhook security, pen test before production (§32.5).

## Running

```bash
npm run test            # all workspaces
npm run test --workspace apps/api
```

## Phase 1 tests

- `apps/api` — health endpoints return the expected shape and status.
- `packages/shared-types` — role constants/type guards behave as expected.

## Rules

- No real personal data in test fixtures; use fictional seed data.
- Do not use mocks as a permanent replacement for real security controls.
