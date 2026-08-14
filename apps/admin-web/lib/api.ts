import 'server-only';

/** Base URL of the QiBook API. Server-side only — never exposed to the browser. */
const API_BASE_URL = process.env.API_BASE_URL ?? 'http://localhost:3000';

/** Error carrying the upstream HTTP status so callers can map it to UX/messages. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly body?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

interface ApiRequestOptions {
  method?: string;
  /** JSON-serializable request body. */
  body?: unknown;
  /** Opaque bearer token for authenticated calls. */
  token?: string;
  /** Next.js fetch cache/revalidate controls. */
  cache?: RequestCache;
  headers?: Record<string, string>;
}

function extractMessage(body: unknown, fallback: string): string {
  if (body && typeof body === 'object' && 'message' in body) {
    const message = (body as { message: unknown }).message;
    if (Array.isArray(message)) return message.join(', ');
    if (typeof message === 'string') return message;
  }
  return fallback;
}

/**
 * Typed JSON call to the API. Throws {@link ApiError} on non-2xx responses so
 * callers can branch on `status` (e.g. 401 → invalid credentials, 429 → locked).
 */
export async function apiFetch<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const { method = 'GET', body, token, cache, headers = {} } = options;

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    cache: cache ?? 'no-store',
    headers: {
      Accept: 'application/json',
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const text = await response.text();
  const parsed: unknown = text ? JSON.parse(text) : undefined;

  if (!response.ok) {
    throw new ApiError(response.status, extractMessage(parsed, response.statusText), parsed);
  }

  return parsed as T;
}
