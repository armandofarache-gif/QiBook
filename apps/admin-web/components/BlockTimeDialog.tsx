'use client';

import { useEffect, useRef, useState } from 'react';

const TYPES = [
  { id: 'day', label: 'יום שלם' },
  { id: 'hours', label: 'טווח שעות' },
  { id: 'weekly', label: 'חוזר שבועי' },
];

export function BlockTimeButton({
  variant = 'primary',
  label = '＋ חסימת זמן',
}: {
  variant?: 'primary' | 'outline';
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const [type, setType] = useState('day');
  const dialogRef = useRef<HTMLDivElement>(null);
  const firstFieldRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    firstFieldRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  const btnClass = variant === 'outline' ? 'btn btn-outline btn-sm' : 'btn btn-primary btn-sm';

  return (
    <>
      <button type="button" className={btnClass} onClick={() => setOpen(true)}>
        {label}
      </button>

      {open && (
        <div
          className="modal-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div
            ref={dialogRef}
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="block-title"
          >
            <div className="modal-head">
              <h2 id="block-title">חסימת זמן</h2>
              <button
                type="button"
                className="icon-btn"
                aria-label="סגירה"
                onClick={() => setOpen(false)}
              >
                ✕
              </button>
            </div>

            <form onSubmit={(e) => e.preventDefault()} className="stack">
              <div className="field">
                <label id="block-type-label">סוג</label>
                <div className="pills" role="group" aria-labelledby="block-type-label">
                  {TYPES.map((t) => {
                    const active = type === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        className={active ? 'pill active' : 'pill'}
                        aria-pressed={active}
                        onClick={() => setType(t.id)}
                      >
                        {t.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label htmlFor="from">מתאריך</label>
                  <input
                    ref={firstFieldRef}
                    id="from"
                    type="date"
                    defaultValue="2026-08-03"
                    dir="ltr"
                  />
                </div>
                <div className="field">
                  <label htmlFor="to">עד תאריך</label>
                  <input id="to" type="date" defaultValue="2026-08-05" dir="ltr" />
                </div>
              </div>

              <div className="field">
                <label htmlFor="reason">סיבה פנימית (לא מוצגת למטופלים)</label>
                <input id="reason" placeholder="לימודים / חופשה" />
              </div>

              <p className="note">
                בזמן חסום המטופל רואה ״לא זמין״ בלבד — הסיבה הפנימית לעולם אינה נחשפת.
              </p>

              <div className="modal-actions">
                <button type="submit" className="btn btn-primary" onClick={() => setOpen(false)}>
                  שמירת חסימה
                </button>
                <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>
                  ביטול
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
