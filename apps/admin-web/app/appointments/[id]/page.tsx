import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { AppShell } from '@/components/AppShell';
import { getSessionToken } from '@/lib/session';
import { getAppointmentDetail } from '@/lib/data';
import { appointmentStatusMeta } from '@/lib/appointment-status';
import { AppointmentActions } from './AppointmentActions';

export const dynamic = 'force-dynamic';

export default async function AppointmentDetailPage({ params }: { params: { id: string } }) {
  const token = getSessionToken();
  if (!token) redirect('/login');

  const appt = await getAppointmentDetail(token, params.id);
  if (!appt) notFound();

  const status = appointmentStatusMeta(appt.status);

  return (
    <AppShell>
      <div className="stage-head">
        <h1>פרטי תור</h1>
        <Link href="/calendar" className="btn btn-ghost btn-sm">
          ‹ חזרה ליומן
        </Link>
      </div>

      <div className="card">
        <div className="detail-head">
          <span className={`badge ${status.badge}`}>{status.label}</span>
        </div>
        <dl className="detail-grid">
          <div>
            <dt>מטופל</dt>
            <dd>
              {appt.patientName}
              {appt.patientPhone && (
                <span dir="ltr" className="meta">
                  {' · '}
                  {appt.patientPhone}
                </span>
              )}
            </dd>
          </div>
          <div>
            <dt>טיפול</dt>
            <dd>
              {appt.color && (
                <span className="swatch" style={{ background: appt.color }} aria-hidden="true" />
              )}
              {appt.treatmentName}
              {appt.durationMinutes ? ` · ${appt.durationMinutes} דק׳` : ''}
            </dd>
          </div>
          <div>
            <dt>מטפל</dt>
            <dd>{appt.practitionerName}</dd>
          </div>
          <div>
            <dt>מועד</dt>
            <dd className="tabnums">
              {appt.dateLabel} · {appt.timeLabel}–{appt.endTimeLabel}
            </dd>
          </div>
          {appt.operationalNote && (
            <div>
              <dt>הערה</dt>
              <dd>{appt.operationalNote}</dd>
            </div>
          )}
        </dl>
      </div>

      <div className="card">
        <div className="section-title">פעולות</div>
        <AppointmentActions id={appt.id} status={appt.status} />
      </div>
    </AppShell>
  );
}
