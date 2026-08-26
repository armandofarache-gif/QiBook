'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { updateClinicSettingsAction } from '@/lib/settings-actions';
import type { ApiClinicSettings } from '@/lib/data';

const LANGUAGES = [
  { id: 'he', label: 'עברית' },
  { id: 'en', label: 'אנגלית' },
];

export function SettingsForm({ settings }: { settings: ApiClinicSettings }) {
  const router = useRouter();
  const [name, setName] = useState(settings.name);
  const [timezone, setTimezone] = useState(settings.timezone);
  const [language, setLanguage] = useState(settings.defaultLanguage);
  const [phone, setPhone] = useState(settings.phone ?? '');
  const [address, setAddress] = useState(settings.address ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();

  function save() {
    setError(null);
    setSaved(false);
    startTransition(async () => {
      const result = await updateClinicSettingsAction({
        name,
        timezone,
        defaultLanguage: language,
        phone,
        address,
      });
      if (result.ok) {
        setSaved(true);
        router.refresh();
      } else {
        setError(result.error);
      }
    });
  }

  return (
    <div className="card">
      <div className="section-title">פרטי הקליניקה</div>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <div className="field">
          <label htmlFor="clinic-name">שם הקליניקה</label>
          <input
            id="clinic-name"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setSaved(false);
            }}
            placeholder="קליניקה לרפואה סינית"
          />
        </div>
        <div className="field">
          <label htmlFor="clinic-phone">טלפון</label>
          <input
            id="clinic-phone"
            dir="ltr"
            value={phone}
            onChange={(e) => {
              setPhone(e.target.value);
              setSaved(false);
            }}
            placeholder="03-1234567"
          />
        </div>
        <div className="field">
          <label htmlFor="clinic-address">כתובת</label>
          <input
            id="clinic-address"
            value={address}
            onChange={(e) => {
              setAddress(e.target.value);
              setSaved(false);
            }}
            placeholder="רחוב ומספר, עיר"
          />
        </div>
        <div className="field">
          <label htmlFor="clinic-tz">אזור זמן</label>
          <input
            id="clinic-tz"
            dir="ltr"
            value={timezone}
            onChange={(e) => {
              setTimezone(e.target.value);
              setSaved(false);
            }}
          />
        </div>
        <div className="field">
          <label htmlFor="clinic-lang">שפת ברירת מחדל</label>
          <select
            id="clinic-lang"
            value={language}
            onChange={(e) => {
              setLanguage(e.target.value);
              setSaved(false);
            }}
          >
            {LANGUAGES.map((l) => (
              <option key={l.id} value={l.id}>
                {l.label}
              </option>
            ))}
          </select>
        </div>

        {error && (
          <p className="auth-error" role="alert">
            {error}
          </p>
        )}
        {saved && !error && (
          <p className="note" role="status">
            ההגדרות נשמרו.
          </p>
        )}

        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? 'שומר…' : 'שמירה'}
        </button>
      </form>
    </div>
  );
}
