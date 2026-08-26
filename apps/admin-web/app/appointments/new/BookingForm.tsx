'use client';

import { useEffect, useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import type { BookingReference } from '@/lib/data';
import { createAppointmentAction, getDaySlots, type SlotOption } from '@/lib/booking-actions';

function normalizePhone(value: string): string {
  return value.replace(/\D/g, '');
}

export function BookingForm({ reference }: { reference: BookingReference }) {
  const router = useRouter();
  const { patients, treatments, practitioners } = reference;

  const [patientId, setPatientId] = useState('');
  const [patientSearch, setPatientSearch] = useState('');
  const [treatmentTypeId, setTreatmentTypeId] = useState(treatments[0]?.id ?? '');
  const [practitionerId, setPractitionerId] = useState(practitioners[0]?.id ?? '');
  const [date, setDate] = useState('');
  const [slots, setSlots] = useState<SlotOption[]>([]);
  const [startAt, setStartAt] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loadingSlots, startLoadingSlots] = useTransition();
  const [submitting, startSubmitting] = useTransition();

  const selectedPatient = patients.find((p) => p.id === patientId);

  const filteredPatients = useMemo(() => {
    const q = patientSearch.trim();
    if (!q) return patients.slice(0, 8);
    const digits = normalizePhone(q);
    return patients
      .filter(
        (p) =>
          p.name.includes(q) ||
          (digits.length > 0 && p.phone && normalizePhone(p.phone).includes(digits)),
      )
      .slice(0, 8);
  }, [patients, patientSearch]);

  // Reload slots whenever the practitioner/treatment/date change.
  useEffect(() => {
    setStartAt('');
    setSlots([]);
    if (!practitionerId || !treatmentTypeId || !date) return;
    startLoadingSlots(async () => {
      const result = await getDaySlots(practitionerId, treatmentTypeId, date);
      setSlots(result);
    });
  }, [practitionerId, treatmentTypeId, date]);

  const canSubmit = Boolean(patientId && treatmentTypeId && practitionerId && startAt);

  const submit = () => {
    if (!canSubmit) return;
    setError(null);
    startSubmitting(async () => {
      const result = await createAppointmentAction({
        patientId,
        practitionerId,
        treatmentTypeId,
        startAt,
        operationalNote: note.trim() || undefined,
      });
      if (result.ok) {
        router.push(`/appointments/${result.id}`);
      } else {
        setError(result.error);
      }
    });
  };

  return (
    <div className="form-grid">
      <div className="card stack">
        <div className="field">
          <label htmlFor="patient-search">מטופל</label>
          {selectedPatient ? (
            <div className="selected-patient">
              <span>
                {selectedPatient.name}
                {selectedPatient.phone && (
                  <span dir="ltr" className="meta">
                    {' · '}
                    {selectedPatient.phone}
                  </span>
                )}
              </span>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  setPatientId('');
                  setPatientSearch('');
                }}
              >
                שינוי
              </button>
            </div>
          ) : (
            <>
              <input
                id="patient-search"
                type="search"
                value={patientSearch}
                onChange={(e) => setPatientSearch(e.target.value)}
                placeholder="חיפוש לפי שם או טלפון…"
              />
              <ul className="patient-list">
                {filteredPatients.map((p) => (
                  <li key={p.id}>
                    <button type="button" onClick={() => setPatientId(p.id)}>
                      <span>{p.name}</span>
                      {p.phone && (
                        <span dir="ltr" className="meta">
                          {p.phone}
                        </span>
                      )}
                    </button>
                  </li>
                ))}
                {filteredPatients.length === 0 && (
                  <li className="empty">לא נמצאו מטופלים תואמים.</li>
                )}
              </ul>
            </>
          )}
        </div>

        <div className="field">
          <label htmlFor="treatment">סוג טיפול</label>
          <select
            id="treatment"
            value={treatmentTypeId}
            onChange={(e) => setTreatmentTypeId(e.target.value)}
          >
            {treatments.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </div>

        {practitioners.length > 1 && (
          <div className="field">
            <label htmlFor="practitioner">מטפל</label>
            <select
              id="practitioner"
              value={practitionerId}
              onChange={(e) => setPractitionerId(e.target.value)}
            >
              {practitioners.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.displayName}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="field">
          <label htmlFor="date">תאריך</label>
          <input
            id="date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            dir="ltr"
          />
        </div>

        <div className="field">
          <label htmlFor="note">הערה תפעולית (רשות)</label>
          <textarea
            id="note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={2}
            placeholder="נראה למנהל/ת בלבד"
          />
        </div>
      </div>

      <div className="stack">
        <div className="card">
          <span className="badge badge-info">מועדים פנויים</span>
          {!date && <p className="note">בחרו תאריך כדי לראות מועדים פנויים.</p>}
          {date && loadingSlots && <p className="note">טוען מועדים…</p>}
          {date && !loadingSlots && slots.length === 0 && (
            <p className="note">אין מועדים פנויים בתאריך זה.</p>
          )}
          {slots.length > 0 && (
            <div className="slots">
              {slots.map((s) => (
                <button
                  key={s.startAt}
                  type="button"
                  className={`slot${startAt === s.startAt ? ' selected' : ''}`}
                  aria-pressed={startAt === s.startAt}
                  onClick={() => setStartAt(s.startAt)}
                >
                  {s.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {error && (
          <p className="auth-error" role="alert">
            {error}
          </p>
        )}

        <p className="note">השמירה מתבצעת עם נעילה למניעת הזמנה כפולה (double-booking).</p>

        <button
          type="button"
          className="btn btn-primary btn-block"
          disabled={!canSubmit || submitting}
          aria-busy={submitting}
          onClick={submit}
        >
          {submitting ? 'שומר…' : 'שמירת התור'}
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-block"
          onClick={() => router.push('/calendar')}
        >
          ביטול
        </button>
      </div>
    </div>
  );
}
