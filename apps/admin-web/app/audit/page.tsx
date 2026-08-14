import { AppShell } from '@/components/AppShell';

const EVENTS = [
  {
    when: '28.7.2026 09:41',
    actor: 'רותם (מנהלת)',
    action: 'עדכון תור',
    detail: 'דנה כהן · שינוי מועד ל-10:00',
  },
  {
    when: '28.7.2026 08:12',
    actor: 'מערכת',
    action: 'שליחת התראה',
    detail: 'אישור תור · WhatsApp',
  },
  {
    when: '27.7.2026 17:55',
    actor: 'רותם (מנהלת)',
    action: 'ביטול תור',
    detail: 'יוסי לוי · סיבה: מטופל ביקש',
  },
  {
    when: '27.7.2026 16:03',
    actor: 'מערכת',
    action: 'רשימת המתנה',
    detail: 'הצעה נשלחה · טווינא',
  },
];

export default function AuditPage() {
  return (
    <AppShell>
      <div className="stage-head">
        <h1>יומני ביקורת</h1>
        <div className="date">30 הימים האחרונים</div>
      </div>

      <div className="card">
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
            {EVENTS.map((e) => (
              <tr key={e.when + e.action}>
                <td className="tabnums">{e.when}</td>
                <td>{e.actor}</td>
                <td>
                  <span className="badge badge-info">{e.action}</span>
                </td>
                <td>{e.detail}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AppShell>
  );
}
