'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { deleteBlockedPeriodAction } from '@/lib/availability-actions';
import type { BlockRow } from '@/lib/data';

export function AvailabilityBlocks({
  practitionerId,
  blocks,
}: {
  practitionerId: string | null;
  blocks: BlockRow[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);

  function remove(id: string) {
    if (!practitionerId) return;
    setError(null);
    setRemovingId(id);
    startTransition(async () => {
      const result = await deleteBlockedPeriodAction(practitionerId, id);
      setRemovingId(null);
      if (result.ok) {
        router.refresh();
      } else {
        setError(result.error);
      }
    });
  }

  return (
    <div className="card">
      <div className="section-title">חסימות זמן קרובות</div>

      {blocks.length === 0 && <p className="note">אין חסימות זמן קרובות.</p>}

      {blocks.map((b) => (
        <div className="row block-row" key={b.id}>
          <span className="who">
            {b.title}
            <span className="block-tag">{b.category}</span>
          </span>
          <span className="block-when">
            <span className="meta tabnums">{b.when}</span>
            <button
              type="button"
              className="icon-btn"
              aria-label={`מחיקת חסימה: ${b.title}`}
              onClick={() => remove(b.id)}
              disabled={pending && removingId === b.id}
            >
              ✕
            </button>
          </span>
        </div>
      ))}

      {error && (
        <p className="auth-error" role="alert">
          {error}
        </p>
      )}

      <p className="note">חסימות מונעות הזמנת תורים בטווח שנבחר.</p>
    </div>
  );
}
