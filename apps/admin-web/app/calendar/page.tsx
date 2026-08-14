import { redirect } from 'next/navigation';
import { getSessionToken } from '@/lib/session';
import { getCalendarWeek } from '@/lib/data';
import { CalendarView } from './CalendarView';

export const dynamic = 'force-dynamic';

export default async function CalendarPage({ searchParams }: { searchParams: { week?: string } }) {
  const token = getSessionToken();
  if (!token) redirect('/login');

  const week = await getCalendarWeek(token, searchParams.week);
  return <CalendarView week={week} />;
}
