import 'server-only';
import { apiFetch } from './api';
import { getSessionToken, type UserView } from './session';

/** Fetch the authenticated admin from the API, or null when unauthenticated. */
export async function getCurrentUser(): Promise<UserView | null> {
  const token = getSessionToken();
  if (!token) return null;
  try {
    const result = await apiFetch<{ user: UserView }>('/auth/me', { token });
    return result.user;
  } catch {
    return null;
  }
}
