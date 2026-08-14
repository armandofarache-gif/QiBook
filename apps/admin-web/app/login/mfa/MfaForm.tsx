'use client';

import { useEffect, useRef, useState } from 'react';
import { useFormState } from 'react-dom';
import { OtpInput } from '@/components/OtpInput';
import { SubmitButton } from '@/components/SubmitButton';
import { verifyMfaAction, type AuthFormState } from '@/lib/auth-actions';

const initialState: AuthFormState = {};

/** Client-side MFA code form: binds the OTP value to the verify server action. */
export function MfaForm() {
  const [state, formAction] = useFormState(verifyMfaAction, initialState);
  const [code, setCode] = useState('');
  const formRef = useRef<HTMLFormElement>(null);
  const submittedCode = useRef<string>('');

  // Auto-submit once six digits are entered, after the hidden field has
  // committed the full value (avoids submitting a stale, partial code).
  useEffect(() => {
    if (code.length === 6 && submittedCode.current !== code) {
      submittedCode.current = code;
      formRef.current?.requestSubmit();
    }
  }, [code]);

  return (
    <form className="auth-form" action={formAction} ref={formRef}>
      <input type="hidden" name="code" value={code} />
      <OtpInput onChange={setCode} />

      {state.error && (
        <p className="auth-error" role="alert">
          {state.error}
        </p>
      )}

      <SubmitButton pendingLabel="מאמת…">אימות</SubmitButton>

      <a className="link" href="#">
        שליחה חוזרת של הקוד
      </a>
    </form>
  );
}
