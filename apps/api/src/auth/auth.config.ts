/**
 * Authentication configuration derived from environment variables, with safe
 * defaults. Secrets themselves are never read here (they are referenced from a
 * managed store); these are non-secret tuning parameters.
 */
export interface AuthConfig {
  otp: {
    length: number;
    ttlSeconds: number;
    maxAttempts: number;
    /** Max OTP requests per phone within the request window. */
    requestMax: number;
    requestWindowSeconds: number;
  };
  session: {
    ttlSeconds: number;
  };
  admin: {
    /** Failed attempts before temporary lockout. */
    lockoutThreshold: number;
    lockoutSeconds: number;
    loginMax: number;
    loginWindowSeconds: number;
    /** Accepted TOTP drift window (steps). */
    mfaWindow: number;
    /** Short-lived window to complete MFA after password step. */
    mfaChallengeTtlSeconds: number;
  };
}

export const AUTH_CONFIG_KEY = 'auth';

function int(value: string | undefined, fallback: number): number {
  if (value === undefined || value === '') return fallback;
  const parsed = Number.parseInt(value, 10);
  return Number.isNaN(parsed) || parsed <= 0 ? fallback : parsed;
}

export function loadAuthConfig(env: NodeJS.ProcessEnv = process.env): AuthConfig {
  return {
    otp: {
      length: int(env.OTP_LENGTH, 6),
      ttlSeconds: int(env.OTP_EXPIRATION_SECONDS, 300),
      maxAttempts: int(env.OTP_MAX_ATTEMPTS, 5),
      requestMax: int(env.OTP_REQUEST_MAX, 5),
      requestWindowSeconds: int(env.OTP_REQUEST_WINDOW_SECONDS, 900),
    },
    session: {
      ttlSeconds: int(env.SESSION_TTL_SECONDS, 60 * 60 * 24 * 30),
    },
    admin: {
      lockoutThreshold: int(env.ADMIN_LOCKOUT_THRESHOLD, 5),
      lockoutSeconds: int(env.ADMIN_LOCKOUT_SECONDS, 900),
      loginMax: int(env.ADMIN_LOGIN_MAX, 10),
      loginWindowSeconds: int(env.ADMIN_LOGIN_WINDOW_SECONDS, 900),
      mfaWindow: int(env.ADMIN_MFA_WINDOW, 1),
      mfaChallengeTtlSeconds: int(env.ADMIN_MFA_CHALLENGE_TTL_SECONDS, 300),
    },
  };
}
