# Security

> Status: living document. Describes intended controls. **No compliance is
> claimed.** Production readiness requires professional security assessment and
> penetration testing (spec §11, §22, §32.5).

## Principles

Privacy by Design · Security by Design · Least Privilege · Defense in Depth ·
Secure Defaults · Separation of Duties · Zero Trust between critical components.

## Authorization

- Every backend endpoint performs **server-side authorization**.
- RBAC is enforced via guards; no reliance on client-side checks or hidden UI.
- Roles: `patient`, `admin`, `staff` (future), `super_admin` (restricted).
- ABAC is prepared for future sensitive medical features.

## Encryption

- TLS 1.2+ in transit.
- Database encryption at rest and encrypted backups _(infra, later phase)_.
- Secrets encrypted and referenced from a managed store; never in source.
- Mobile secrets stored in Keychain / Keystore.
- Admin sessions use Secure, HttpOnly cookies with appropriate SameSite.
- Documented rotation procedures for keys and secrets.

## Authentication (implemented from Phase 2)

- **Patient login** uses phone + one-time code (OTP): short-lived, single-use
  codes stored only as SHA-256 hashes of `${challengeId}:${code}`, attempt caps,
  request rate limiting, constant-time comparison, and **no phone-existence
  enumeration** (uniform responses). A verified code creates a minimal patient
  account (profile completed later).
- **Admin login** is two-step: password, then **mandatory TOTP MFA**. A password
  alone never yields a usable session. Repeated failures trigger a **temporary
  account lockout**. Re-authentication is available for sensitive actions.
- **Sessions** are opaque, server-side tokens (see ADR-0008): 256-bit random,
  stored hashed at rest, with expiration, per-device/session listing, single and
  bulk revocation ("terminate all sessions"), and **new-device login** audit
  events.

## Passwords (admin)

- **scrypt** (memory-hard, Node core) hashing with cost parameters encoded in the
  stored hash; documented as satisfying the "Argon2id or equivalent" control
  (ADR-0010). Never store or log plaintext.
- Constant-time verification; a dummy verification runs for unknown accounts to
  resist user enumeration via timing.
- Breach/strength checks where appropriate; token revocation after security
  changes.

## Application security (OWASP-aligned)

Protect against SQL/NoSQL injection, XSS, CSRF, SSRF, IDOR, broken access
control, brute force, replay, mass assignment, insecure deserialization, path
traversal, open redirects, unsafe uploads, session fixation, clickjacking, and
credential stuffing.

## Rate limiting

Applied to OTP request/verify, admin login, availability search, appointment
create/reschedule/cancel, notifications, webhooks, data export, and password
reset _(implemented from Phase 2)_.

## Logging & audit

- Never log OTP values, tokens, passwords, or sensitive content.
- Mask phone numbers, e.g. `050******7`.
- Audit logs are append-only for regular users and capture actor, action,
  entity, timestamp, correlation ID, and minimized before/after values.

## Reporting a vulnerability

Use the private contact channel defined during deployment (placeholder — set a
security contact before launch). Do not open public issues for security reports.
