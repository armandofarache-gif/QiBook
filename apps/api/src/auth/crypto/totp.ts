import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

/**
 * RFC 6238 TOTP (Time-based One-Time Password) used for mandatory Admin MFA,
 * implemented with Node's standard `crypto` (HMAC-SHA1). Compatible with
 * Google Authenticator, Authy, 1Password, etc.
 */

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function base32Encode(buffer: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = '';
  for (const byte of buffer) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

export function base32Decode(input: string): Buffer {
  const clean = input.toUpperCase().replace(/=+$/, '').replace(/\s+/g, '');
  let bits = 0;
  let value = 0;
  const output: number[] = [];
  for (const char of clean) {
    const index = BASE32_ALPHABET.indexOf(char);
    if (index === -1) throw new Error('Invalid base32 character');
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      output.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(output);
}

/** Generate a new base32-encoded TOTP secret (default 160 bits). */
export function generateTotpSecret(bytes = 20): string {
  return base32Encode(randomBytes(bytes));
}

export interface TotpOptions {
  /** Unix time in milliseconds. Defaults to now. */
  time?: number;
  /** Time step in seconds. */
  step?: number;
  /** Epoch offset in seconds. */
  t0?: number;
  /** Number of digits. */
  digits?: number;
}

function hotp(secret: Buffer, counter: number, digits: number): string {
  const counterBuffer = Buffer.alloc(8);
  counterBuffer.writeBigUInt64BE(BigInt(counter));
  const digest = createHmac('sha1', secret).update(counterBuffer).digest();
  const offset = digest[digest.length - 1] & 0x0f;
  const binary =
    ((digest[offset] & 0x7f) << 24) |
    ((digest[offset + 1] & 0xff) << 16) |
    ((digest[offset + 2] & 0xff) << 8) |
    (digest[offset + 3] & 0xff);
  return (binary % 10 ** digits).toString().padStart(digits, '0');
}

export function generateTotp(secretBase32: string, options: TotpOptions = {}): string {
  const { time = Date.now(), step = 30, t0 = 0, digits = 6 } = options;
  const counter = Math.floor((Math.floor(time / 1000) - t0) / step);
  return hotp(base32Decode(secretBase32), counter, digits);
}

/**
 * Verify a TOTP token allowing a small clock-drift window. The comparison is
 * constant-time and evaluates every window step to avoid early-exit timing.
 */
export function verifyTotp(
  token: string,
  secretBase32: string,
  options: TotpOptions & { window?: number } = {},
): boolean {
  const { time = Date.now(), step = 30, t0 = 0, digits = 6, window = 1 } = options;
  if (!/^\d+$/.test(token) || token.length !== digits) return false;

  const secret = base32Decode(secretBase32);
  const currentCounter = Math.floor((Math.floor(time / 1000) - t0) / step);
  const tokenBuffer = Buffer.from(token, 'utf8');
  let matched = false;
  for (let offset = -window; offset <= window; offset += 1) {
    const candidate = hotp(secret, currentCounter + offset, digits);
    const candidateBuffer = Buffer.from(candidate, 'utf8');
    if (
      candidateBuffer.length === tokenBuffer.length &&
      timingSafeEqual(candidateBuffer, tokenBuffer)
    ) {
      matched = true;
    }
  }
  return matched;
}

/** Build an `otpauth://` provisioning URI for authenticator-app enrollment. */
export function totpKeyUri(secretBase32: string, accountLabel: string, issuer: string): string {
  const label = encodeURIComponent(`${issuer}:${accountLabel}`);
  const params = new URLSearchParams({
    secret: secretBase32,
    issuer,
    algorithm: 'SHA1',
    digits: '6',
    period: '30',
  });
  return `otpauth://totp/${label}?${params.toString()}`;
}
