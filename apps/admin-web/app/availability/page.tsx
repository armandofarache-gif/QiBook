import { redirect } from 'next/navigation';
import { AppShell } from '@/components/AppShell';
import { ElementDots } from '@/components/Motifs';
import { BlockTimeButton } from '@/components/BlockTimeDialog';
import { getSessionToken } from '@/lib/session';
import { getAvailabilityOverview } from '@/lib/data';
import { AvailabilityBlocks } from './AvailabilityBlocks';

export const dynamic = 'force-dynamic';

export default async function AvailabilityPage() {
  const token = getSessionToken();
  if (!token) redirect('/login');

  const { practitionerId, weekly, blocks } = await getAvailabilityOverview(token);

  return (
    <AppShell>
      <div className="stage-head">
        <div>
          <h1>זמינות</h1>
          <ElementDots />
        </div>
        {practitionerId && <BlockTimeButton practitionerId={practitionerId} />}
      </div>

      <div className="grid grid-2">
        <div className="card">
          <div className="section-title">שעות פעילות שבועיות</div>
          {weekly.map((h) => (
            <div className="row" key={h.day}>
              <span className="who">{h.day}</span>
              <span className={h.open ? 'meta tabnums' : 'meta'}>{h.range}</span>
            </div>
          ))}
        </div>

        <AvailabilityBlocks practitionerId={practitionerId} blocks={blocks} />
      </div>
    </AppShell>
  );
}
