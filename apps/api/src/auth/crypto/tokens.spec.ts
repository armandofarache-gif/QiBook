import { generateNumericCode, hashToken, maskPhone, safeEqualHex } from './tokens';

describe('token helpers', () => {
  it('generates numeric codes of the requested length', () => {
    for (let i = 0; i < 50; i += 1) {
      const code = generateNumericCode(6);
      expect(code).toHaveLength(6);
      expect(code).toMatch(/^\d{6}$/);
    }
  });

  it('rejects unreasonable code lengths', () => {
    expect(() => generateNumericCode(2)).toThrow();
    expect(() => generateNumericCode(12)).toThrow();
  });

  it('hashes tokens deterministically and compares in constant time', () => {
    const a = hashToken('secret-token');
    const b = hashToken('secret-token');
    expect(a).toEqual(b);
    expect(safeEqualHex(a, b)).toBe(true);
    expect(safeEqualHex(a, hashToken('other'))).toBe(false);
  });

  it('masks phone numbers keeping only head and tail digits', () => {
    expect(maskPhone('0501234567')).toBe('050****567');
    expect(maskPhone('+972 50-123-4567')).toBe('972******567');
    expect(maskPhone('12')).toBe('**');
  });
});
