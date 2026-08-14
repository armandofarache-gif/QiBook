import { base32Decode, base32Encode, generateTotp, generateTotpSecret, verifyTotp } from './totp';

describe('TOTP (RFC 6238)', () => {
  it('round-trips base32 encoding', () => {
    const original = Buffer.from('12345678901234567890', 'ascii');
    const encoded = base32Encode(original);
    expect(base32Decode(encoded).equals(original)).toBe(true);
  });

  it('matches the RFC 6238 SHA-1 test vector', () => {
    // RFC 6238 seed "12345678901234567890" -> base32; T=59s, step=30, 8 digits.
    const secret = base32Encode(Buffer.from('12345678901234567890', 'ascii'));
    const code = generateTotp(secret, { time: 59 * 1000, step: 30, t0: 0, digits: 8 });
    expect(code).toBe('94287082');
  });

  it('generates and verifies a token within the drift window', () => {
    const secret = generateTotpSecret();
    const now = Date.now();
    const token = generateTotp(secret, { time: now });
    expect(verifyTotp(token, secret, { time: now })).toBe(true);
    // One step earlier still accepted with window = 1.
    expect(verifyTotp(token, secret, { time: now + 30_000, window: 1 })).toBe(true);
  });

  it('rejects an invalid or out-of-window token', () => {
    const secret = generateTotpSecret();
    const now = Date.now();
    expect(verifyTotp('000000', secret, { time: now })).toBe(false);
    const token = generateTotp(secret, { time: now });
    expect(verifyTotp(token, secret, { time: now + 5 * 60_000, window: 1 })).toBe(false);
  });
});
