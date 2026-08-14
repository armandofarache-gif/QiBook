'use client';

import { useFormState } from 'react-dom';
import { SealMark, ElementDots, EnsoBackdrop } from '@/components/Motifs';
import { SubmitButton } from '@/components/SubmitButton';
import { loginAction, type AuthFormState } from '@/lib/auth-actions';

const initialState: AuthFormState = {};

export default function LoginPage() {
  const [state, formAction] = useFormState(loginAction, initialState);

  return (
    <main className="auth">
      <section className="auth-card" aria-labelledby="login-title">
        <EnsoBackdrop />

        <div className="auth-brand">
          <SealMark />
          <div>
            <div className="wordmark">QiBook</div>
            <div className="subtitle">מערכת ניהול תורים · רפואה סינית</div>
          </div>
        </div>

        <h1 id="login-title">כניסת מנהל</h1>

        <form className="auth-form" action={formAction} noValidate>
          <div className="field">
            <label htmlFor="email">דוא״ל</label>
            <input
              id="email"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="username"
              placeholder="name@clinic.co.il"
              dir="ltr"
              required
            />
          </div>

          <div className="field">
            <label htmlFor="password">סיסמה</label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              placeholder="••••••••••"
              required
            />
          </div>

          {state.error && (
            <p className="auth-error" role="alert">
              {state.error}
            </p>
          )}

          <SubmitButton pendingLabel="מתחבר…">כניסה</SubmitButton>

          <a className="link" href="#">
            שכחתי סיסמה
          </a>
        </form>

        <p className="auth-hint">
          <ElementDots />
          אימות דו-שלבי (MFA) חובה · נעילה זמנית לאחר ניסיונות כושלים.
        </p>
      </section>
    </main>
  );
}
