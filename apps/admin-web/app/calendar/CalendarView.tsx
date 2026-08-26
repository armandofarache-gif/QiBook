'use client';

import { Fragment, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AppShell } from '@/components/AppShell';
import { BlockTimeButton } from '@/components/BlockTimeDialog';
import type { CalendarWeek, PlacedAppointment } from '@/lib/data';

const VIEWS = [
  { id: 'day', label: 'יום' },
  { id: 'week', label: 'שבוע' },
  { id: 'month', label: 'חודש' },
];

const PENDING_STATUSES = new Set(['pending', 'awaiting_confirmation']);

export function CalendarView({ week }: { week: CalendarWeek }) {
  const [view, setView] = useState('week');
  const router = useRouter();

  const byCell = new Map<string, PlacedAppointment[]>();
  for (const appt of week.appointments) {
    const key = `${appt.col}-${appt.row}`;
    const list = byCell.get(key);
    if (list) list.push(appt);
    else byCell.set(key, [appt]);
  }

  return (
    <AppShell>
      <div className="stage-head">
        <h1>יומן</h1>
        <div className="date">‹ {week.rangeLabel} ›</div>
      </div>

      <div className="toolbar">
        <div className="seg" role="tablist" aria-label="תצוגת יומן">
          {VIEWS.map((v) => (
            <button
              key={v.id}
              role="tab"
              aria-selected={view === v.id}
              className={view === v.id ? 'active' : undefined}
              onClick={() => setView(v.id)}
            >
              {v.label}
            </button>
          ))}
        </div>
        <div className="week-range">
          <button
            className="icon-btn"
            aria-label="שבוע קודם"
            onClick={() => router.push(`/calendar?week=${week.prevWeek}`)}
          >
            ›
          </button>
          <span className="tabnums">{week.rangeLabel}</span>
          <button
            className="icon-btn"
            aria-label="שבוע הבא"
            onClick={() => router.push(`/calendar?week=${week.nextWeek}`)}
          >
            ‹
          </button>
        </div>
        <span className="spacer" />
        <BlockTimeButton practitionerId={week.practitionerId} variant="outline" label="חסימת זמן" />
        <button className="btn btn-primary btn-sm" onClick={() => router.push('/appointments/new')}>
          ＋ תור חדש
        </button>
      </div>

      <div className="weekgrid" role="grid" aria-label="יומן שבועי">
        <div className="corner" />
        {week.days.map((d) => (
          <div key={d.num} className={`head${d.today ? ' today' : ''}`} role="columnheader">
            {d.label}
            <span className="dnum">{d.num}</span>
          </div>
        ))}

        {week.hours.map((hour, rowIndex) => (
          <Fragment key={hour}>
            <div className="hour" role="rowheader">
              {hour}
            </div>
            {week.days.map((d, colIndex) => {
              const cellClass = ['cell', d.today ? 'today' : '', d.closed ? 'closed' : '']
                .filter(Boolean)
                .join(' ');
              const appts = byCell.get(`${colIndex}-${rowIndex}`) ?? [];
              return (
                <div key={`${d.num}-${hour}`} className={cellClass} role="gridcell">
                  {appts.map((appt) => (
                    <button
                      key={appt.id}
                      className={`appt${PENDING_STATUSES.has(appt.status) ? ' pending' : ''}`}
                      style={
                        appt.color
                          ? {
                              borderInlineStartColor: appt.color,
                              borderInlineStartWidth: 3,
                              borderInlineStartStyle: 'solid',
                            }
                          : undefined
                      }
                      onClick={() => router.push(`/appointments/${appt.id}`)}
                    >
                      <span className="who">{appt.patientName}</span>
                      {appt.timeLabel} · {appt.treatmentName}
                    </button>
                  ))}
                </div>
              );
            })}
          </Fragment>
        ))}
      </div>

      <p className="note">
        גרירת תור מעבירה אותו למשבצת חדשה עם בדיקת זמינות בשרת ואישור לפני שמירה.
      </p>

      <div className="legend" style={{ marginTop: 'var(--qb-space-4)' }}>
        <span>
          <i style={{ background: 'var(--qb-color-brand)' }} /> תור מאושר
        </span>
        <span>
          <i style={{ background: 'var(--qb-color-warning)' }} /> ממתין לאישור
        </span>
        <span>
          <i style={{ background: 'var(--qb-color-surface-muted)' }} /> זמן חסום
        </span>
      </div>
    </AppShell>
  );
}
