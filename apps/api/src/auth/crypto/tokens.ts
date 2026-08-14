import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';

/**
 * Low-level, framework-agnostic token and hashing helpers used across the auth
 * layer. All comparisons of secret material are constant-time.
 */

/** Generate a high-entropy, URL-safe opaque token (default 256 bits). */
export function generateOpaqueToken(bytes = 32): string {
  return randomBytes(bytes).toString('base64url');
}

/** Deterministically hash a token for at-rest storage (never store raw tokens). */
export function hashToken(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

/** Constant-time comparison of two hex-encoded digests of equal length. */
export function safeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  const ab = Buffer.from(a, 'hex');
  const bb = Buffer.from(b, 'hex');
  if (ab.length !== bb.length) return false;
  return timingSafeEqual(ab, bb);
}

/**
 * Generate a numeric one-time code with cryptographically secure randomness.
 * Uses rejection-free `randomInt` and left-pads to the requested length.
 */
export function generateNumericCode(digits = 6): string {
  if (digits < 4 || digits > 10) {
    throw new Error('OTP length must be between 4 and 10 digits');
  }
  const upperExclusive = 10 ** digits;
  return randomInt(0, upperExclusive).toString().padStart(digits, '0');
}

/**
 * Mask a phone number for safe logging/audit, e.g. `0501234567` -> `050****567`.
 * Keeps the first 3 and last 3 characters of the digit sequence.
 */
export function maskPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length <= 4) return '*'.repeat(digits.length);
  const head = digits.slice(0, 3);
  const tail = digits.slice(-3);
  const masked = '*'.repeat(Math.max(1, digits.length - head.length - tail.length));
  return `${head}${masked}${tail}`;
}
