/**
 * Typed application configuration loaded from environment variables.
 * Only non-secret, foundational values are read in Phase 1. Secrets are
 * referenced from a managed store (see `.env.example`) and wired in later.
 */
export interface AppConfig {
  env: string;
  port: number;
  apiBaseUrl: string;
  defaultTimezone: string;
}

const DEFAULTS = {
  env: 'development',
  port: 3000,
  apiBaseUrl: 'http://localhost:3000',
  defaultTimezone: 'Asia/Jerusalem',
} as const;

function parsePort(value: string | undefined, fallback: number): number {
  if (!value) return fallback;
  const parsed = Number.parseInt(value, 10);
  if (Number.isNaN(parsed) || parsed <= 0 || parsed > 65535) {
    throw new Error(`Invalid PORT value: "${value}"`);
  }
  return parsed;
}

/** Build the application configuration from `process.env`. */
export function loadAppConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  return {
    env: env.APP_ENV ?? DEFAULTS.env,
    port: parsePort(env.PORT, DEFAULTS.port),
    apiBaseUrl: env.API_BASE_URL ?? DEFAULTS.apiBaseUrl,
    defaultTimezone: env.DEFAULT_TIMEZONE ?? DEFAULTS.defaultTimezone,
  };
}

/** `@nestjs/config` factory namespace key. */
export const APP_CONFIG_KEY = 'app';
