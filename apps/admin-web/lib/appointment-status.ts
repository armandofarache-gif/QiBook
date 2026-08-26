/** Hebrew label + badge class for each appointment status. */
const STATUS_META: Record<string, { label: string; badge: string }> = {
  pending: { label: 'ממתין לאישור', badge: 'badge-info' },
  confirmed: { label: 'מאושר', badge: 'badge-accent' },
  awaiting_confirmation: { label: 'ממתין לאישור הגעה', badge: 'badge-info' },
  rescheduled: { label: 'נדחה למועד חדש', badge: 'badge-info' },
  completed: { label: 'הושלם', badge: 'badge' },
  no_show: { label: 'לא הופיע', badge: 'badge-danger' },
  cancelled_by_patient: { label: 'בוטל ע״י מטופל', badge: 'badge-danger' },
  cancelled_by_admin: { label: 'בוטל ע״י מנהל', badge: 'badge-danger' },
};

export function appointmentStatusMeta(status: string): { label: string; badge: string } {
  return STATUS_META[status] ?? { label: status, badge: 'badge-info' };
}

/** Quick actions available for a given status, in display order. */
export const ACTIONS_BY_STATUS: Record<string, string[]> = {
  pending: ['approve', 'cancel'],
  confirmed: ['complete', 'no-show', 'cancel'],
  awaiting_confirmation: ['confirm-attendance', 'cancel'],
  rescheduled: ['approve', 'cancel'],
};
