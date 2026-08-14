import { AppShell } from '@/components/AppShell';
import { ElementDots } from '@/components/Motifs';
import { BlockTimeButton } from '@/components/BlockTimeDialog';

const HOURS = [
  { day: 'ראשון', range: '09:00 – 13:00 · 16:00 – 19:00', open: true },
  { day: 'שני', range: '09:00 – 13:00', open: true },
  { day: 'שלישי', range: '09:00 – 13:00 · 16:00 – 19:00', open: true },
  { day: 'רביעי', range: '16:00 – 20:00', open: true },
  { day: 'חמישי', range: '09:00 – 14:00', open: true },
  { day: 'שישי', range: 'סגור', open: false },
  { day: 'שבת', range: 'סגור', open: false },
];

const BLOCKS = [
  { title: 'לימודים', when: 'יום ד׳ 30.7 · 09:00 – 12:00' },
  { title: 'חופשה', when: '5.8 – 9.8 · כל היום' },
];

export default function AvailabilityPage() {
  return (
    <AppShell>
      <div className="stage-head">
        <div>
          <h1>זמינות</h1>
          <ElementDots />
        </div>
        <BlockTimeButton />
      </div>

      <div className="grid grid-2">
        <div className="card">
          <div className="section-title">שעות פעילות שבועיות</div>
          {HOURS.map((h) => (
            <div className="row" key={h.day}>
              <span className="who">{h.day}</span>
              <span className={h.open ? 'meta tabnums' : 'meta'}>{h.range}</span>
            </div>
          ))}
        </div>

        <div className="card">
          <div className="section-title">חסימות זמן קרובות</div>
          {BLOCKS.map((b) => (
            <div className="row" key={b.title}>
              <span className="who">{b.title}</span>
              <span className="meta tabnums">{b.when}</span>
            </div>
          ))}
          <p className="note">חסימות מונעות הזמנת תורים בטווח שנבחר.</p>
        </div>
      </div>
    </AppShell>
  );
}
