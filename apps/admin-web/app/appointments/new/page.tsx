'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AppShell } from '@/components/AppShell';

const CHANNELS = [
  { id: 'whatsapp', label: 'WhatsApp' },
  { id: 'push', label: 'Push' },
  { id: 'email', label: 'דוא״ל' },
];

const CHECKS = [
  { tone: 'ok', mark: '✓', text: 'אין חפיפה עם תור קיים' },
  { tone: 'ok', mark: '✓', text: 'בתוך שעות הפעילות' },
  { tone: 'ok', mark: '✓', text: 'מרווח (buffer) נשמר' },
  { tone: 'warn', mark: '!', text: 'קרוב לחסימת ״לימודים״' },
];

export default function NewAppointmentPage() {
  const router = useRouter();
  const [channels, setChannels] = useState<string[]>(['whatsapp', 'push']);

  const toggle = (id: string) =>
    setChannels((prev) => (prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]));

  return (
    <AppShell>
      <div className="stage-head">
        <h1>תור חדש</h1>
        <div className="date">יום ג׳, 28.7.2026</div>
      </div>

      <form className="form-grid" onSubmit={(e) => e.preventDefault()}>
        <div className="card stack">
          <div className="field">
            <label htmlFor="patient">מטופל</label>
            <input
              id="patient"
              type="search"
              defaultValue="דנה כהן · 050-•••-••27"
              placeholder="חיפוש לפי שם או טלפון…"
            />
          </div>

          <div className="field">
            <label htmlFor="treatment">סוג טיפול</label>
            <select id="treatment" defaultValue="followup">
              <option value="followup">טיפול המשך · 60 דק׳</option>
              <option value="tuina">טווינא · 50 דק׳</option>
              <option value="consult">ייעוץ ראשוני · 75 דק׳</option>
              <option value="short">טיפול קצר · 30 דק׳</option>
            </select>
          </div>

          <div className="field-row">
            <div className="field">
              <label htmlFor="date">תאריך</label>
              <input id="date" type="date" defaultValue="2026-07-28" dir="ltr" />
            </div>
            <div className="field">
              <label htmlFor="time">שעה</label>
              <input id="time" type="time" defaultValue="10:00" dir="ltr" />
            </div>
          </div>

          <div className="field">
            <label id="channels-label">ערוצי הודעה</label>
            <div className="pills" role="group" aria-labelledby="channels-label">
              {CHANNELS.map((c) => {
                const active = channels.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    className={active ? 'pill active' : 'pill'}
                    aria-pressed={active}
                    onClick={() => toggle(c.id)}
                  >
                    {c.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="stack">
          <div className="card">
            <span className="badge badge-info">בדיקת זמינות בשרת</span>
            <div className="checks">
              {CHECKS.map((c) => (
                <div className="checkrow" key={c.text}>
                  <span className={`dot ${c.tone}`} aria-hidden="true">
                    {c.mark}
                  </span>
                  {c.text}
                </div>
              ))}
            </div>
          </div>

          <p className="note">השמירה מתבצעת עם נעילה למניעת הזמנה כפולה (double-booking).</p>

          <button
            type="submit"
            className="btn btn-primary btn-block"
            onClick={() => router.push('/calendar')}
          >
            שמירת התור
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-block"
            onClick={() => router.push('/calendar')}
          >
            ביטול
          </button>
        </div>
      </form>
    </AppShell>
  );
}
