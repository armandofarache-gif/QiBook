import type { AppointmentStatus } from './entities';

/** Allowed status transitions for appointments (spec §10.3). */
const TRANSITIONS: Record<AppointmentStatus, AppointmentStatus[]> = {
  pending: [
    'confirmed',
    'awaiting_confirmation',
    'rescheduled',
    'cancelled_by_patient',
    'cancelled_by_admin',
    'no_show',
    'completed',
  ],
  confirmed: [
    'awaiting_confirmation',
    'rescheduled',
    'cancelled_by_patient',
    'cancelled_by_admin',
    'completed',
    'no_show',
  ],
  awaiting_confirmation: [
    'confirmed',
    'rescheduled',
    'cancelled_by_patient',
    'cancelled_by_admin',
    'no_show',
  ],
  rescheduled: [
    'confirmed',
    'awaiting_confirmation',
    'rescheduled',
    'cancelled_by_patient',
    'cancelled_by_admin',
    'completed',
    'no_show',
  ],
  cancelled_by_patient: [],
  cancelled_by_admin: [],
  completed: [],
  no_show: [],
};

const ACTIVE: AppointmentStatus[] = [
  'pending',
  'confirmed',
  'awaiting_confirmation',
  'rescheduled',
];

export function isActiveStatus(status: AppointmentStatus): boolean {
  return ACTIVE.includes(status);
}

export function canTransition(from: AppointmentStatus, to: AppointmentStatus): boolean {
  return TRANSITIONS[from].includes(to);
}
