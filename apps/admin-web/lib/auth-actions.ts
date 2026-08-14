'use server';

import { redirect } from 'next/navigation';
import { apiFetch, ApiError } from './api';
import {
  clearChallengeCookie,
  clearEnrollmentCookie,
  clearSessionCookie,
  getChallengeToken,
  getSessionToken,
  setChallengeCookie,
  setEnrollmentCookie,
  setSessionCookie,
  type EnrollmentInfo,
  type UserView,
} from './session';

interface AdminLoginResponse {
  mfaRequired: true;
  mfaEnrolled: boolean;
  challengeToken: string;
  expiresInSeconds: number;
}

interface AdminSessionResponse {
  accessToken: string;
  tokenType: 'Bearer';
  expiresAt: number;
  isNewDevice: boolean;
  user: UserView;
}

/** Result of a form-bound auth action, surfaced back to the client for display. */
export interface AuthFormState {
  error?: string;
}

function mapLoginError(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 401) return 'דוא״ל או סיסמה שגויים.';
    if (error.status === 429) return 'יותר מדי ניסיונות. נסו שוב מאוחר יותר.';
  }
  return 'אירעה שגיאה בהתחברות. נסו שוב.';
}

function mapVerifyError(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 401) return 'קוד האימות שגוי. נסו שוב.';
    if (error.status === 429) return 'יותר מדי ניסיונות. נסו שוב מאוחר יותר.';
  }
  return 'אירעה שגיאה באימות. נסו שוב.';
}

/** Step 1: verify the admin password and open an MFA challenge. */
export async function loginAction(
  _prevState: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const email = String(formData.get('email') ?? '').trim();
  const password = String(formData.get('password') ?? '');
  if (!email || !password) {
    return { error: 'נא להזין דוא״ל וסיסמה.' };
  }

  let result: AdminLoginResponse;
  try {
    result = await apiFetch<AdminLoginResponse>('/auth/admin/login', {
      method: 'POST',
      body: { email, password, deviceLabel: 'QiBook Admin Web' },
    });
  } catch (error) {
    return { error: mapLoginError(error) };
  }

  setChallengeCookie(result.challengeToken, result.expiresInSeconds);

  if (!result.mfaEnrolled) {
    try {
      const enrollment = await apiFetch<EnrollmentInfo>('/auth/admin/mfa/enroll', {
        method: 'POST',
        body: { challengeToken: result.challengeToken },
      });
      setEnrollmentCookie(enrollment, result.expiresInSeconds);
    } catch (error) {
      return { error: mapLoginError(error) };
    }
  } else {
    clearEnrollmentCookie();
  }

  redirect('/login/mfa');
}

/** Step 2: verify the TOTP code and establish the admin session. */
export async function verifyMfaAction(
  _prevState: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const code = String(formData.get('code') ?? '').replace(/\D/g, '');
  const challengeToken = getChallengeToken();

  if (!challengeToken) {
    return { error: 'תוקף ההתחברות פג. יש להתחבר מחדש.' };
  }
  if (!/^\d{6,8}$/.test(code)) {
    return { error: 'יש להזין קוד בן 6 ספרות.' };
  }

  let result: AdminSessionResponse;
  try {
    result = await apiFetch<AdminSessionResponse>('/auth/admin/mfa/verify', {
      method: 'POST',
      body: { challengeToken, code },
    });
  } catch (error) {
    return { error: mapVerifyError(error) };
  }

  setSessionCookie(result.accessToken, result.expiresAt);
  clearChallengeCookie();
  clearEnrollmentCookie();

  redirect('/dashboard');
}

/** Revoke the current session and return to the login screen. */
export async function logoutAction(): Promise<void> {
  const token = getSessionToken();
  if (token) {
    try {
      await apiFetch('/auth/session', { method: 'DELETE', token });
    } catch {
      // Best-effort server revocation; the local cookie is cleared regardless.
    }
  }
  clearSessionCookie();
  clearChallengeCookie();
  clearEnrollmentCookie();
  redirect('/login');
}
