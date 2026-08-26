'use server';

import { revalidatePath } from 'next/cache';
import { apiFetch, ApiError } from './api';
import { getSessionToken } from './session';
import { listAvailability, timeLabel } from './data';

export interface SlotOption {
  startAt: string;
  label: string;
}

/** Bookable start times for a practitioner/treatment on a single local day. */
export async function getDaySlots(
  practitionerId: string,
  treatmentTypeId: string,
  date: string,
): Promise<SlotOption[]> {
  const token = getSessionToken();
  if (!token || !practitionerId || !treatmentTypeId || !date) return [];
  const days = await listAvailability(token, {
    practitionerId,
    treatmentTypeId,
    from: date,
    to: date,
  });
  const day = days.find((d) => d.date === date) ?? days[0];
  if (!day) return [];
  return day.slots.map((s) => ({ startAt: s.startAt, label: timeLabel(s.startAt) }));
}

export interface CreateAppointmentInput {
  patientId: string;
  practitionerId: string;
  treatmentTypeId: string;
  startAt: string;
  operationalNote?: string;
}

export type CreateAppointmentResult = { ok: true; id: string } | { ok: false; error: string };

export async function createAppointmentAction(
  input: CreateAppointmentInput,
): Promise<CreateAppointmentResult> {
  const token = getSessionToken();
  if (!token) return { ok: false, error: 'פג תוקף החיבור. יש להתחבר מחדש.' };
  if (!input.patientId || !input.practitionerId || !input.treatmentTypeId || !input.startAt) {
    return { ok: false, error: 'יש למלא מטופל, טיפול, מטפל ומועד.' };
  }

  try {
    const created = await apiFetch<{ id: string }>('/admin/appointments', {
      method: 'POST',
      token,
      body: {
        patientId: input.patientId,
        practitionerId: input.practitionerId,
        treatmentTypeId: input.treatmentTypeId,
        startAt: input.startAt,
        operationalNote: input.operationalNote || undefined,
      },
    });
    revalidatePath('/calendar');
    revalidatePath('/dashboard');
    return { ok: true, id: created.id };
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status === 409) {
        return { ok: false, error: 'המועד שנבחר אינו זמין עוד. יש לבחור מועד אחר.' };
      }
      return { ok: false, error: error.message };
    }
    return { ok: false, error: 'שגיאה בשמירת התור.' };
  }
}
