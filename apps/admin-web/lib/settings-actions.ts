'use server';

import { revalidatePath } from 'next/cache';
import { apiFetch, ApiError } from './api';
import { getSessionToken } from './session';

export interface UpdateClinicSettingsInput {
  name: string;
  timezone: string;
  defaultLanguage: string;
  address?: string;
  phone?: string;
  cancellationPolicy?: string;
}

export type SaveSettingsResult = { ok: true } | { ok: false; error: string };

export async function updateClinicSettingsAction(
  input: UpdateClinicSettingsInput,
): Promise<SaveSettingsResult> {
  const token = getSessionToken();
  if (!token) return { ok: false, error: 'פג תוקף החיבור. יש להתחבר מחדש.' };
  if (!input.name.trim()) return { ok: false, error: 'יש להזין שם קליניקה.' };
  if (!input.timezone.trim()) return { ok: false, error: 'יש להזין אזור זמן.' };

  try {
    await apiFetch('/admin/clinic-settings', {
      method: 'PATCH',
      token,
      body: {
        name: input.name.trim(),
        timezone: input.timezone.trim(),
        defaultLanguage: input.defaultLanguage,
        address: input.address?.trim() || undefined,
        phone: input.phone?.trim() || undefined,
        cancellationPolicy: input.cancellationPolicy?.trim() || undefined,
      },
    });
    revalidatePath('/settings');
    return { ok: true };
  } catch (error) {
    if (error instanceof ApiError) return { ok: false, error: error.message };
    return { ok: false, error: 'שגיאה בשמירת ההגדרות.' };
  }
}
