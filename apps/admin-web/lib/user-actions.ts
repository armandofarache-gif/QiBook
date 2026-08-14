'use server';

import { getCurrentUser } from './auth';

/**
 * Non-sensitive summary of the signed-in admin for the app bar. Called from the
 * client shell after mount; returns null when unauthenticated.
 */
export async function getAdminBar(): Promise<{
  name: string;
  initial: string;
  roleLabel: string;
} | null> {
  const user = await getCurrentUser();
  if (!user) return null;

  const name =
    [user.firstName, user.lastName].filter(Boolean).join(' ').trim() ||
    user.email?.split('@')[0] ||
    'מנהל/ת';
  const initial = (user.firstName?.[0] ?? user.email?.[0] ?? '·').toUpperCase();
  const roleLabel = user.roles.includes('admin') ? 'מנהלת' : 'צוות';

  return { name, initial, roleLabel };
}
