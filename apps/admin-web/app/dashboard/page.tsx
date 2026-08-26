import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AppShell } from '@/components/AppShell';
import { ElementDots } from '@/components/Motifs';
import { getSessionToken } from '@/lib/session';
import { getDashboardData, type EnrichedAppointment } from '@/lib/data';

export const dynamic = 'force-dynamic';

const STATUS_META: Record<string, { label: string; badge: string }> = {
  pending: { label: 'ממתין לאישור', badge: 'badge-info' },
  awaiting_confirmation: { label: 'ממתין לאישור הגעה', badge: 'badge-accent' },
};

function statusMeta(status: string): { label: string; badge: string } {
  return STATUS_META[status] ?? { label: status, badge: 'badge-info' };
}

export default async function DashboardPage() {
  const token = getSessionToken();
  if (!token) redirect('/login');

  const data = await getDashboardData(token);

  const stats = [
    { label: 'תורים היום', value: String(data.todayCount), delta: 'מתוזמנים להיום', tone: '' },
    { label: 'השבוע', value: String(data.weekCount), delta: 'תורים פעילים', tone: 'up' },
    { label: 'שעות פנויות היום', value: String(data.freeHint), delta: 'הערכה', tone: '' },
    {
      label: 'דורש טיפול',
      value: String(data.needsAttention.length),
      delta: data.needsAttention.length ? '▲ לטיפול' : 'הכול מטופל',
      tone: data.needsAttention.length ? 'warn' : '',
    },
  ];

  return (
    <AppShell>
      <div className="stage-head">
        <div>
          <h1>לוח בקרה</h1>
          <ElementDots />
        </div>
        <div className="date">{data.todayLabel}</div>
      </div>

      <div className="grid grid-4" style={{ marginBottom: 'var(--qb-space-6)' }}>
        {stats.map((s) => (
          <div key={s.label} className="card stat">
            <div className="label">{s.label}</div>
            <div className="value">{s.value}</div>
            <div className={`delta ${s.tone}`}>{s.delta}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-2" style={{ marginBottom: 'var(--qb-space-6)' }}>
        <div className="card">
          <div className="section-title">התור הבא</div>
          {data.next ? (
            <>
              <div className="next-apt">
                <div>
                  <div className="who">{data.next.patientName}</div>
                  <div className="meta">
                    {data.next.treatmentName}
                    {data.next.durationMinutes ? ` · ${data.next.durationMinutes} דק׳` : ''}
                  </div>
                </div>
                <div style={{ textAlign: 'start' }}>
                  <div className="time tabnums">{data.next.timeLabel}</div>
                </div>
              </div>
              <div style={{ marginTop: 'var(--qb-space-4)' }}>
                <Link href={`/appointments/${data.next.id}`} className="btn btn-ghost">
                  פתיחת התור
                </Link>
              </div>
            </>
          ) : (
            <p className="meta">אין תורים קרובים.</p>
          )}
        </div>

        <div className="card">
          <div className="section-title">ביטולים אחרונים</div>
          {data.recentCancellations.length ? (
            data.recentCancellations.map((c) => (
              <div key={c.id} className="row">
                <span className="who">{c.patientName}</span>
                <span className="meta tabnums">{c.timeLabel}</span>
              </div>
            ))
          ) : (
            <p className="meta">אין ביטולים לאחרונה.</p>
          )}
        </div>
      </div>

      <div className="card">
        <div className="section-title">דורש טיפול</div>
        {data.needsAttention.length ? (
          <table className="table">
            <thead>
              <tr>
                <th scope="col">סטטוס</th>
                <th scope="col">מטופל</th>
                <th scope="col">מועד</th>
                <th scope="col">פעולה</th>
              </tr>
            </thead>
            <tbody>
              {data.needsAttention.map((n: EnrichedAppointment) => {
                const meta = statusMeta(n.status);
                return (
                  <tr key={n.id}>
                    <td>
                      <span className={`badge ${meta.badge}`}>{meta.label}</span>
                    </td>
                    <td>{n.patientName}</td>
                    <td className="tabnums">{n.timeLabel}</td>
                    <td>
                      <Link href={`/appointments/${n.id}`} className="btn btn-ghost">
                        פתיחה
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <p className="meta">אין פריטים הדורשים טיפול.</p>
        )}
      </div>
    </AppShell>
  );
}
