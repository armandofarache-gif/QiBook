import { redirect } from 'next/navigation';
import { AppShell } from '@/components/AppShell';
import { getSessionToken } from '@/lib/session';
import { getAuditLog } from '@/lib/data';

export const dynamic = 'force-dynamic';

const BADGE_CLASS = {
  info: 'badge badge-info',
  accent: 'badge badge-accent',
  danger: 'badge badge-danger',
} as const;

export default async function AuditPage() {
  const token = getSessionToken();
  if (!token) redirect('/login');

  const events = await getAuditLog(token);

  return (
    <AppShell>
      <div className="stage-head">
        <h1>יומני ביקורת</h1>
        <div className="date">{events.length} רשומות אחרונות</div>
      </div>

      <div className="card">
        {events.length === 0 ? (
          <p className="note">אין רשומות ביקורת להצגה.</p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th scope="col">מועד</th>
                <th scope="col">מבצע</th>
                <th scope="col">פעולה</th>
                <th scope="col">פרטים</th>
              </tr>
            </thead>
            <tbody>
              {events.map((e) => (
                <tr key={e.id}>
                  <td className="tabnums">{e.when}</td>
                  <td>{e.actor}</td>
                  <td>
                    <span className={BADGE_CLASS[e.tone]}>{e.action}</span>
                  </td>
                  <td>{e.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </AppShell>
  );
}
