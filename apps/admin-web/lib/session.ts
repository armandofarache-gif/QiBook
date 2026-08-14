import 'server-only';
import { cookies } from 'next/headers';

/** HttpOnly cookie holding the opaque admin session (access) token. */
export const SESSION_COOKIE = 'qb_session';
/** HttpOnly cookie holding the short-lived MFA challenge token between steps. */
export const CHALLENGE_COOKIE = 'qb_challenge';
/** HttpOnly cookie holding first-login TOTP enrollment details (short-lived). */
export const ENROLL_COOKIE = 'qb_enroll';

/** TOTP enrollment payload shown once during first admin login. */
export interface EnrollmentInfo {
  secret: string;
  otpauthUri: string;
}

/** Non-sensitive user projection returned by the API. */
export interface UserView {
  id: string;
  phone: string;
  email?: string;
  firstName?: string;
  lastName?: string;
  language: string;
  roles: string[];
  status: string;
}

const isProduction = process.env.NODE_ENV === 'production';

function baseCookieOptions() {
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax' as const,
    path: '/',
  };
}

/** Persist the issued admin session token in an HttpOnly cookie. */
export function setSessionCookie(token: string, expiresAt: number): void {
  cookies().set(SESSION_COOKIE, token, {
    ...baseCookieOptions(),
    expires: new Date(expiresAt),
  });
}

export function getSessionToken(): string | undefined {
  return cookies().get(SESSION_COOKIE)?.value;
}

export function clearSessionCookie(): void {
  cookies().delete(SESSION_COOKIE);
}

/** Store the MFA challenge token for the second auth step (short-lived). */
export function setChallengeCookie(token: string, expiresInSeconds: number): void {
  cookies().set(CHALLENGE_COOKIE, token, {
    ...baseCookieOptions(),
    maxAge: expiresInSeconds,
  });
}

export function getChallengeToken(): string | undefined {
  return cookies().get(CHALLENGE_COOKIE)?.value;
}

export function clearChallengeCookie(): void {
  cookies().delete(CHALLENGE_COOKIE);
}

/** Store first-login enrollment details so the MFA screen can show the secret. */
export function setEnrollmentCookie(info: EnrollmentInfo, expiresInSeconds: number): void {
  cookies().set(ENROLL_COOKIE, JSON.stringify(info), {
    ...baseCookieOptions(),
    maxAge: expiresInSeconds,
  });
}

export function getEnrollmentInfo(): EnrollmentInfo | undefined {
  const raw = cookies().get(ENROLL_COOKIE)?.value;
  if (!raw) return undefined;
  try {
    return JSON.parse(raw) as EnrollmentInfo;
  } catch {
    return undefined;
  }
}

export function clearEnrollmentCookie(): void {
  cookies().delete(ENROLL_COOKIE);
}
