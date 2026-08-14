import { InMemoryRateLimiter } from './rate-limiter';

describe('InMemoryRateLimiter', () => {
  it('allows attempts up to the limit then blocks', async () => {
    const limiter = new InMemoryRateLimiter();
    const key = 'otp:request:test';
    expect((await limiter.consume(key, 3, 1000)).allowed).toBe(true);
    expect((await limiter.consume(key, 3, 1000)).allowed).toBe(true);
    expect((await limiter.consume(key, 3, 1000)).allowed).toBe(true);
    const blocked = await limiter.consume(key, 3, 1000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterMs).toBeGreaterThan(0);
  });

  it('resets after the window elapses', async () => {
    jest.useFakeTimers();
    try {
      const limiter = new InMemoryRateLimiter();
      const key = 'admin:login:1.2.3.4';
      await limiter.consume(key, 1, 1000);
      expect((await limiter.consume(key, 1, 1000)).allowed).toBe(false);
      jest.advanceTimersByTime(1001);
      expect((await limiter.consume(key, 1, 1000)).allowed).toBe(true);
    } finally {
      jest.useRealTimers();
    }
  });

  it('clears a key on reset', async () => {
    const limiter = new InMemoryRateLimiter();
    const key = 'k';
    await limiter.consume(key, 1, 1000);
    await limiter.reset(key);
    expect((await limiter.consume(key, 1, 1000)).allowed).toBe(true);
  });
});
