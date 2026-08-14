/**
 * Rate limiting abstraction. A single fixed-window counter keyed by an
 * arbitrary string (e.g. `otp:request:<phone>` or `admin:login:<ip>`).
 *
 * The in-memory implementation below is used until Phase 3 wires a
 * Redis-backed implementation for multi-instance correctness. The interface
 * and DI token stay stable so the swap is transparent to callers.
 */
export const RATE_LIMITER = Symbol('RATE_LIMITER');

export interface RateLimitDecision {
  /** Whether this attempt is permitted. */
  allowed: boolean;
  /** Remaining attempts in the current window. */
  remaining: number;
  /** Milliseconds until the window resets. */
  retryAfterMs: number;
}

export interface RateLimiter {
  /**
   * Register an attempt against `key`. Returns whether it is allowed given the
   * `limit` per `windowMs`. Non-allowed attempts still count toward the window
   * to resist bypass via spamming.
   */
  consume(key: string, limit: number, windowMs: number): Promise<RateLimitDecision>;
  /** Clear the counter for a key (e.g. after a successful verification). */
  reset(key: string): Promise<void>;
}

interface WindowState {
  count: number;
  resetAt: number;
}

export class InMemoryRateLimiter implements RateLimiter {
  private readonly windows = new Map<string, WindowState>();

  async consume(key: string, limit: number, windowMs: number): Promise<RateLimitDecision> {
    const now = Date.now();
    const existing = this.windows.get(key);

    if (!existing || existing.resetAt <= now) {
      const state: WindowState = { count: 1, resetAt: now + windowMs };
      this.windows.set(key, state);
      return { allowed: true, remaining: Math.max(0, limit - 1), retryAfterMs: windowMs };
    }

    existing.count += 1;
    const retryAfterMs = existing.resetAt - now;
    if (existing.count > limit) {
      return { allowed: false, remaining: 0, retryAfterMs };
    }
    return { allowed: true, remaining: Math.max(0, limit - existing.count), retryAfterMs };
  }

  async reset(key: string): Promise<void> {
    this.windows.delete(key);
  }
}
