import { redirect } from 'next/navigation';
import { AppShell } from '@/components/AppShell';
import { getSessionToken } from '@/lib/session';
import { getBookingReference } from '@/lib/data';
import { BookingForm } from './BookingForm';

export const dynamic = 'force-dynamic';

export default async function NewAppointmentPage() {
  const token = getSessionToken();
  if (!token) redirect('/login');

  const reference = await getBookingReference(token);

  return (
    <AppShell>
      <div className="stage-head">
        <h1>תור חדש</h1>
      </div>
      <BookingForm reference={reference} />
    </AppShell>
  );
}
