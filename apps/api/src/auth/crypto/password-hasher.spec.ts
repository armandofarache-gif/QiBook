import { hashPassword, verifyPassword } from './password-hasher';

describe('password hasher (scrypt)', () => {
  it('produces a verifiable, salted hash', async () => {
    const hash = await hashPassword('Correct horse battery staple!');
    expect(hash.startsWith('scrypt$')).toBe(true);
    await expect(verifyPassword('Correct horse battery staple!', hash)).resolves.toBe(true);
  });

  it('uses a unique salt per hash', async () => {
    const a = await hashPassword('same-password');
    const b = await hashPassword('same-password');
    expect(a).not.toEqual(b);
  });

  it('rejects an incorrect password', async () => {
    const hash = await hashPassword('right-password');
    await expect(verifyPassword('wrong-password', hash)).resolves.toBe(false);
  });

  it('rejects malformed stored hashes', async () => {
    await expect(verifyPassword('x', 'not-a-valid-hash')).resolves.toBe(false);
    await expect(verifyPassword('x', 'bcrypt$1$2$3$4$5')).resolves.toBe(false);
  });
});
