import { AppShell } from '@/components/AppShell';

const TOGGLES = [
  { label: 'התראות WhatsApp', desc: 'אישור, ביטול ושינוי מועד', on: true },
  { label: 'תזכורות 24 שעות מראש', desc: 'נשלחות אוטומטית לפני התור', on: true },
  { label: 'רשימת המתנה אוטומטית', desc: 'הצעת משבצות שהתפנו', on: true },
  { label: 'סנכרון יומן חיצוני', desc: 'Google Calendar', on: false },
];

export default function SettingsPage() {
  return (
    <AppShell>
      <div className="stage-head">
        <h1>הגדרות</h1>
      </div>

      <div className="grid grid-2">
        <div className="card">
          <div className="section-title">פרטי הקליניקה</div>
          <div className="stack">
            <div className="field">
              <label htmlFor="clinic-name">שם הקליניקה</label>
              <input id="clinic-name" defaultValue="קליניקה לרפואה סינית" />
            </div>
            <div className="field">
              <label htmlFor="clinic-tz">אזור זמן</label>
              <input id="clinic-tz" defaultValue="Asia/Jerusalem" dir="ltr" />
            </div>
            <div className="field">
              <label htmlFor="clinic-lang">שפת ברירת מחדל</label>
              <input id="clinic-lang" defaultValue="עברית" />
            </div>
            <button className="btn btn-primary">שמירה</button>
          </div>
        </div>

        <div className="card">
          <div className="section-title">התראות ואוטומציה</div>
          {TOGGLES.map((t) => (
            <div className="toggle" key={t.label}>
              <div>
                <div className="who">{t.label}</div>
                <div className="meta">{t.desc}</div>
              </div>
              <span
                className={t.on ? 'switch' : 'switch off'}
                role="switch"
                aria-checked={t.on}
                aria-label={t.label}
              />
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
