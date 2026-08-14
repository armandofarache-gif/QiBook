import { redirect } from 'next/navigation';
import { SealMark } from '@/components/Motifs';
import { getChallengeToken, getEnrollmentInfo } from '@/lib/session';
import { MfaForm } from './MfaForm';

/** Group the shared secret into readable 4-character blocks. */
function formatSecret(secret: string): string {
  return secret.replace(/(.{4})/g, '$1 ').trim();
}

export default function MfaPage() {
  if (!getChallengeToken()) {
    redirect('/login');
  }
  const enrollment = getEnrollmentInfo();

  return (
    <main className="auth">
      <section className="auth-card auth-center" aria-labelledby="mfa-title">
        <div className="auth-brand">
          <SealMark />
          <div>
            <div className="wordmark">QiBook</div>
            <div className="subtitle">מערכת ניהול תורים · רפואה סינית</div>
          </div>
        </div>

        <h1 id="mfa-title">אימות דו-שלבי</h1>

        {enrollment ? (
          <>
            <p className="auth-sub">
              התחברות ראשונה — הוסיפו את QiBook לאפליקציית האימות והזינו את המפתח:
            </p>
            <code className="enroll-secret" dir="ltr" aria-label="מפתח אימות">
              {formatSecret(enrollment.secret)}
            </code>
          </>
        ) : (
          <p className="auth-sub">הזינו את הקוד מאפליקציית האימות</p>
        )}

        <MfaForm />

        <p className="auth-hint" style={{ textAlign: 'start' }}>
          התראה נשלחת על התחברות ממכשיר חדש. ניתן לנתק את כל ההתחברויות הפעילות.
        </p>
      </section>
    </main>
  );
}
