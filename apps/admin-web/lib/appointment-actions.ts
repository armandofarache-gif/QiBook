'use server';

import { revalidatePath } from 'next/cache';
import { apiFetch } from './api';
import { getSessionToken } from './session';

async function runAction(id: string, action: string, body?: unknown): Promise<void> {
  const token = getSessionToken();
  if (!token || !id) return;
  await apiFetch(`/admin/appointments/${id}/${action}`, { method: 'POST', token, body });
  revalidatePath(`/appointments/${id}`);
  revalidatePath('/calendar');
  revalidatePath('/dashboard');
}

export async function approveAppointment(formData: FormData): Promise<void> {
  await runAction(String(formData.get('id') ?? ''), 'approve');
}

export async function completeAppointment(formData: FormData): Promise<void> {
  await runAction(String(formData.get('id') ?? ''), 'complete');
}

export async function noShowAppointment(formData: FormData): Promise<void> {
  await runAction(String(formData.get('id') ?? ''), 'no-show');
}

export async function confirmAttendanceAppointment(formData: FormData): Promise<void> {
  await runAction(String(formData.get('id') ?? ''), 'confirm-attendance');
}

export async function cancelAppointment(formData: FormData): Promise<void> {
  const reason = String(formData.get('reason') ?? '').trim();
  await runAction(String(formData.get('id') ?? ''), 'cancel', reason ? { reason } : {});
}
