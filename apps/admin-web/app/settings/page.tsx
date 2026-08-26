import { redirect } from 'next/navigation';
import { AppShell } from '@/components/AppShell';
import { getSessionToken } from '@/lib/session';
import { getClinicSettings } from '@/lib/data';
import { SettingsForm } from './SettingsForm';

export const dynamic = 'force-dynamic';

export default async function SettingsPage() {
  const token = getSessionToken();
  if (!token) redirect('/login');

  const settings = await getClinicSettings(token);

  const policy = [
    { label: 'הקדמה מינימלית להזמנה', value: `${settings.minBookingLeadMinutes} דקות` },
    { label: 'טווח הזמנה מרבי מראש', value: `${settings.maxAdvanceDays} ימים` },
    { label: 'ביטול עד', value: `${settings.minCancelHours} שעות לפני` },
    { label: 'שינוי מועד עד', value: `${settings.minRescheduleHours} שעות לפני` },
    { label: 'מרווח משבצות', value: `${settings.slotIntervalMinutes} דקות` },
  ];

  return (
    <AppShell>
      <div className="stage-head">
        <h1>הגדרות</h1>
      </div>

      <div className="grid grid-2">
        <SettingsForm settings={settings} />

        <div className="card">
          <div className="section-title">מדיניות הזמנות</div>
          {policy.map((p) => (
            <div className="row" key={p.label}>
              <span className="who">{p.label}</span>
              <span className="meta tabnums">{p.value}</span>
            </div>
          ))}
          <p className="note">
            מדיניות ההזמנות מוגדרת ברמת המערכת ומשפיעה על חישוב המשבצות הפנויות.
          </p>
        </div>
      </div>
    </AppShell>
  );
}
