'use client';

import { useMemo, useState } from 'react';
import type { PatientRow } from '@/lib/data';

function initials(name: string): string {
  return name.trim().charAt(0);
}

function normalizePhone(value: string): string {
  return value.replace(/[^\d]/g, '');
}

export function PatientsView({ patients }: { patients: PatientRow[] }) {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const term = query.trim();
    if (!term) return patients;
    const digits = normalizePhone(term);
    return patients.filter(
      (p) =>
        p.name.includes(term) || (digits.length > 0 && normalizePhone(p.phone).includes(digits)),
    );
  }, [patients, query]);

  return (
    <>
      <div className="stage-head">
        <h1>מטופלים</h1>
        <div className="date">{patients.length} רשומים</div>
      </div>

      <div className="toolbar">
        <div className="toolbar-search">
          <input
            type="search"
            placeholder="חיפוש לפי שם או טלפון…"
            aria-label="חיפוש מטופלים"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <span className="spacer" />
        <button className="btn btn-primary btn-sm" type="button">
          ＋ מטופל חדש
        </button>
      </div>

      <div className="card">
        {filtered.length ? (
          <table className="table">
            <thead>
              <tr>
                <th scope="col">שם</th>
                <th scope="col">טלפון</th>
                <th scope="col">ביקור אחרון</th>
                <th scope="col">ביקורים</th>
                <th scope="col">פעולה</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((p) => (
                <tr key={p.id}>
                  <td>
                    <span className="cell-lead">
                      <span className="avatar-sm" aria-hidden="true">
                        {initials(p.name)}
                      </span>
                      <span className="who">{p.name}</span>
                    </span>
                  </td>
                  <td dir="ltr" className="tabnums">
                    {p.phone}
                  </td>
                  <td className="tabnums">{p.lastVisitLabel}</td>
                  <td className="tabnums">{p.visits}</td>
                  <td>
                    <button className="btn btn-ghost btn-sm" type="button">
                      תיק מטופל
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="meta">לא נמצאו מטופלים התואמים לחיפוש.</p>
        )}
      </div>
    </>
  );
}
