'use server';

import { revalidatePath } from 'next/cache';
import { apiFetch, ApiError } from './api';
import { getSessionToken } from './session';

const TZ = 'Asia/Jerusalem';
const DAY_MS = 86_400_000;

/** Offset (minutes) of the clinic zone from UTC at the given instant. */
function zoneOffsetMinutes(instant: Date): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(instant);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? '0');
  const asUtc = Date.UTC(
    get('year'),
    get('month') - 1,
    get('day'),
    get('hour'),
    get('minute'),
    get('second'),
  );
  return (asUtc - instant.getTime()) / 60_000;
}

/** Convert a clinic-local wall time (YYYY-MM-DD, HH:mm) to a UTC ISO instant. */
function localToUtcIso(date: string, time: string): string {
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  const naiveUtc = Date.UTC(y, m - 1, d, hh, mm);
  // Resolve the offset at the target instant (handles DST) and correct once.
  const guess = new Date(naiveUtc);
  const offset = zoneOffsetMinutes(guess);
  return new Date(naiveUtc - offset * 60_000).toISOString();
}

export type BlockKind = 'day' | 'hours';

export interface CreateBlockedPeriodInput {
  practitionerId: string;
  title: string;
  category: string;
  kind: BlockKind;
  fromDate: string;
  toDate?: string;
  startTime?: string;
  endTime?: string;
  internalReason?: string;
}

export type ActionResult = { ok: true } | { ok: false; error: string };

export async function createBlockedPeriodAction(
  input: CreateBlockedPeriodInput,
): Promise<ActionResult> {
  const token = getSessionToken();
  if (!token) return { ok: false, error: 'פג תוקף החיבור. יש להתחבר מחדש.' };
  if (!input.practitionerId) return { ok: false, error: 'לא נמצא מטפל.' };
  if (!input.title.trim()) return { ok: false, error: 'יש להזין כותרת לחסימה.' };
  if (!input.fromDate) return { ok: false, error: 'יש לבחור תאריך.' };

  let startAt: string;
  let endAt: string;
  if (input.kind === 'hours') {
    if (!input.startTime || !input.endTime) {
      return { ok: false, error: 'יש לבחור שעת התחלה וסיום.' };
    }
    if (input.endTime <= input.startTime) {
      return { ok: false, error: 'שעת הסיום חייבת להיות אחרי שעת ההתחלה.' };
    }
    startAt = localToUtcIso(input.fromDate, input.startTime);
    endAt = localToUtcIso(input.fromDate, input.endTime);
  } else {
    const toDate = input.toDate || input.fromDate;
    if (toDate < input.fromDate) {
      return { ok: false, error: 'תאריך הסיום חייב להיות אחרי תאריך ההתחלה.' };
    }
    startAt = localToUtcIso(input.fromDate, '00:00');
    // Exclusive end: local midnight of the day after the last blocked day.
    const lastMidnightMs = new Date(localToUtcIso(toDate, '00:00')).getTime();
    endAt = new Date(lastMidnightMs + DAY_MS).toISOString();
  }

  try {
    await apiFetch(`/admin/practitioners/${input.practitionerId}/blocked-periods`, {
      method: 'POST',
      token,
      body: {
        title: input.title.trim(),
        startAt,
        endAt,
        category: input.category,
        internalReason: input.internalReason?.trim() || undefined,
      },
    });
    revalidatePath('/availability');
    revalidatePath('/calendar');
    return { ok: true };
  } catch (error) {
    if (error instanceof ApiError) return { ok: false, error: error.message };
    return { ok: false, error: 'שגיאה בשמירת החסימה.' };
  }
}

export async function deleteBlockedPeriodAction(
  practitionerId: string,
  id: string,
): Promise<ActionResult> {
  const token = getSessionToken();
  if (!token) return { ok: false, error: 'פג תוקף החיבור. יש להתחבר מחדש.' };

  try {
    await apiFetch(`/admin/practitioners/${practitionerId}/blocked-periods/${id}`, {
      method: 'DELETE',
      token,
    });
    revalidatePath('/availability');
    revalidatePath('/calendar');
    return { ok: true };
  } catch (error) {
    if (error instanceof ApiError) return { ok: false, error: error.message };
    return { ok: false, error: 'שגיאה במחיקת החסימה.' };
  }
}
