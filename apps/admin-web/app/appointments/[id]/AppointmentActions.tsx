'use client';

import { SubmitButton } from '@/components/SubmitButton';
import {
  approveAppointment,
  cancelAppointment,
  completeAppointment,
  confirmAttendanceAppointment,
  noShowAppointment,
} from '@/lib/appointment-actions';
import { ACTIONS_BY_STATUS } from '@/lib/appointment-status';

type ActionKey = 'approve' | 'complete' | 'no-show' | 'confirm-attendance';

const BUTTONS: Record<
  ActionKey,
  { fn: (formData: FormData) => Promise<void>; label: string; pending: string; className: string }
> = {
  approve: {
    fn: approveAppointment,
    label: 'אישור התור',
    pending: 'מאשר…',
    className: 'btn btn-primary btn-sm',
  },
  complete: {
    fn: completeAppointment,
    label: 'סימון כהושלם',
    pending: 'שומר…',
    className: 'btn btn-primary btn-sm',
  },
  'no-show': {
    fn: noShowAppointment,
    label: 'לא הופיע',
    pending: 'שומר…',
    className: 'btn btn-outline btn-sm',
  },
  'confirm-attendance': {
    fn: confirmAttendanceAppointment,
    label: 'אישור הגעה',
    pending: 'מאשר…',
    className: 'btn btn-primary btn-sm',
  },
};

export function AppointmentActions({ id, status }: { id: string; status: string }) {
  const actions = ACTIONS_BY_STATUS[status] ?? [];
  if (actions.length === 0) {
    return <p className="meta">לא ניתן לבצע פעולות על תור בסטטוס זה.</p>;
  }

  return (
    <div className="actions-row">
      {actions
        .filter((a): a is ActionKey => a !== 'cancel')
        .map((action) => {
          const cfg = BUTTONS[action];
          return (
            <form key={action} action={cfg.fn}>
              <input type="hidden" name="id" value={id} />
              <SubmitButton className={cfg.className} pendingLabel={cfg.pending}>
                {cfg.label}
              </SubmitButton>
            </form>
          );
        })}

      {actions.includes('cancel') && (
        <form action={cancelAppointment} className="cancel-form">
          <input type="hidden" name="id" value={id} />
          <input
            name="reason"
            type="text"
            placeholder="סיבת ביטול (רשות)"
            aria-label="סיבת ביטול"
          />
          <SubmitButton className="btn btn-outline btn-sm btn-danger" pendingLabel="מבטל…">
            ביטול התור
          </SubmitButton>
        </form>
      )}
    </div>
  );
}
