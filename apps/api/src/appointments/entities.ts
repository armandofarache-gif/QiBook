/**
 * Domain entities for the appointment engine (spec §10-§12). Instant timestamps
 * are ISO-8601 UTC strings. `blockStart`/`blockEnd` are the appointment window
 * extended by the treatment's buffers, used for overlap detection.
 */

export type AppointmentStatus =
  | 'pending'
  | 'confirmed'
  | 'awaiting_confirmation'
  | 'rescheduled'
  | 'cancelled_by_patient'
  | 'cancelled_by_admin'
  | 'completed'
  | 'no_show';

export type AppointmentSource = 'patient_app' | 'admin' | 'waiting_list' | 'import';

/** Statuses that still occupy a slot and therefore count for overlap checks. */
export const ACTIVE_APPOINTMENT_STATUSES: AppointmentStatus[] = [
  'pending',
  'confirmed',
  'awaiting_confirmation',
  'rescheduled',
];

export interface Appointment {
  id: string;
  patientId: string;
  practitionerId: string;
  treatmentTypeId: string;
  locationId?: string;
  startAt: string;
  endAt: string;
  blockStartAt: string;
  blockEndAt: string;
  timezone: string;
  status: AppointmentStatus;
  source: AppointmentSource;
  createdById?: string;
  operationalNote?: string;
  cancellationReasonCode?: string;
  cancellationReason?: string;
  externalCalendarEventId?: string;
  attendanceConfirmedAt?: string;
  previousStartAt?: string;
  previousEndAt?: string;
  createdAt: string;
  updatedAt: string;
  cancelledAt?: string;
}

export interface AppointmentHistoryEntry {
  id: string;
  appointmentId: string;
  action: string;
  oldValues?: Record<string, unknown>;
  newValues?: Record<string, unknown>;
  performedById?: string;
  createdAt: string;
}

export interface IdempotencyRecord {
  id: string;
  key: string;
  userId: string;
  method: string;
  path: string;
  requestHash: string;
  statusCode: number;
  responseBody: unknown;
  createdAt: string;
  expiresAt: string;
}
