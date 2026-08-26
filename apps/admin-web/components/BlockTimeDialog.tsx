'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { createBlockedPeriodAction, type BlockKind } from '@/lib/availability-actions';

const TYPES: { id: BlockKind; label: string }[] = [
  { id: 'day', label: 'יום שלם' },
  { id: 'hours', label: 'טווח שעות' },
];

const CATEGORIES = [
  { id: 'vacation', label: 'חופשה' },
  { id: 'study', label: 'לימודים' },
  { id: 'illness', label: 'מחלה' },
  { id: 'personal', label: 'אישי' },
  { id: 'holiday', label: 'חג' },
  { id: 'other', label: 'אחר' },
];

export function BlockTimeButton({
  practitionerId,
  variant = 'primary',
  label = '＋ חסימת זמן',
}: {
  practitionerId: string | null;
  variant?: 'primary' | 'outline';
  label?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<BlockKind>('day');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('vacation');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('12:00');
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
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

  function submit() {
    if (!practitionerId) {
      setError('לא נמצא מטפל.');
      return;
    }
    setError(null);
    startTransition(async () => {
      const result = await createBlockedPeriodAction({
        practitionerId,
        title,
        category,
        kind: type,
        fromDate,
        toDate: type === 'day' ? toDate || fromDate : undefined,
        startTime: type === 'hours' ? startTime : undefined,
        endTime: type === 'hours' ? endTime : undefined,
        internalReason: reason,
      });
      if (result.ok) {
        setOpen(false);
        setTitle('');
        setReason('');
        setFromDate('');
        setToDate('');
        router.refresh();
      } else {
        setError(result.error);
      }
    });
  }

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

            <form
              onSubmit={(e) => {
                e.preventDefault();
                submit();
              }}
              className="stack"
            >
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

              <div className="field">
                <label htmlFor="block-title-input">כותרת</label>
                <input
                  ref={firstFieldRef}
                  id="block-title-input"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="לימודים / חופשה"
                />
              </div>

              <div className="field">
                <label htmlFor="block-category">קטגוריה</label>
                <select
                  id="block-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  {CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              {type === 'day' ? (
                <div className="field-row">
                  <div className="field">
                    <label htmlFor="from">מתאריך</label>
                    <input
                      id="from"
                      type="date"
                      dir="ltr"
                      value={fromDate}
                      onChange={(e) => setFromDate(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="to">עד תאריך</label>
                    <input
                      id="to"
                      type="date"
                      dir="ltr"
                      value={toDate}
                      onChange={(e) => setToDate(e.target.value)}
                    />
                  </div>
                </div>
              ) : (
                <>
                  <div className="field">
                    <label htmlFor="on-date">תאריך</label>
                    <input
                      id="on-date"
                      type="date"
                      dir="ltr"
                      value={fromDate}
                      onChange={(e) => setFromDate(e.target.value)}
                    />
                  </div>
                  <div className="field-row">
                    <div className="field">
                      <label htmlFor="start-time">משעה</label>
                      <input
                        id="start-time"
                        type="time"
                        dir="ltr"
                        value={startTime}
                        onChange={(e) => setStartTime(e.target.value)}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="end-time">עד שעה</label>
                      <input
                        id="end-time"
                        type="time"
                        dir="ltr"
                        value={endTime}
                        onChange={(e) => setEndTime(e.target.value)}
                      />
                    </div>
                  </div>
                </>
              )}

              <div className="field">
                <label htmlFor="reason">סיבה פנימית (לא מוצגת למטופלים)</label>
                <input
                  id="reason"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="לימודים / חופשה"
                />
              </div>

              <p className="note">
                בזמן חסום המטופל רואה ״לא זמין״ בלבד — הסיבה הפנימית לעולם אינה נחשפת.
              </p>

              {error && (
                <p className="auth-error" role="alert">
                  {error}
                </p>
              )}

              <div className="modal-actions">
                <button type="submit" className="btn btn-primary" disabled={pending}>
                  {pending ? 'שומר…' : 'שמירת חסימה'}
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => setOpen(false)}
                  disabled={pending}
                >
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
