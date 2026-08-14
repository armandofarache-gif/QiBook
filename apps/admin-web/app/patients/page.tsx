import { redirect } from 'next/navigation';
import { AppShell } from '@/components/AppShell';
import { getSessionToken } from '@/lib/session';
import { getPatientsRoster } from '@/lib/data';
import { PatientsView } from './PatientsView';

export const dynamic = 'force-dynamic';

export default async function PatientsPage() {
  const token = getSessionToken();
  if (!token) redirect('/login');

  const patients = await getPatientsRoster(token);

  return (
    <AppShell>
      <PatientsView patients={patients} />
    </AppShell>
  );
}
