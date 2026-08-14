import { utcToZonedDate, dayOfWeek, timeToMinutes } from '../appointments/timezone';
import type { FreedSlot, WaitingListEntry } from './entities';

/** Local "HH:mm" wall-clock time for a UTC instant in `timeZone`. */
export function zonedWallClock(instant: Date, timeZone: string): string {
  const dtf = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hourCycle: 'h23',
    hour: '2-digit',
    minute: '2-digit',
  });
  return dtf.format(instant); // en-GB h23 yields HH:mm
}

/**
 * True when an active waiting-list entry accepts the freed slot: same treatment,
 * matching (or unspecified) practitioner, and the slot's local date/day/time
 * falls within the patient's stated preferences. Empty preference lists mean
 * "any". Evaluated in the appointment's clinic timezone.
 */
export function matchesSlot(entry: WaitingListEntry, slot: FreedSlot): boolean {
  if (entry.status !== 'active') return false;
  if (entry.treatmentTypeId !== slot.treatmentTypeId) return false;
  if (entry.practitionerId && entry.practitionerId !== slot.practitionerId) return false;

  const start = new Date(slot.startAt);
  const localDate = utcToZonedDate(start, slot.timezone);
  if (localDate < entry.dateFrom || localDate > entry.dateTo) return false;

  if (entry.daysOfWeek.length > 0 && !entry.daysOfWeek.includes(dayOfWeek(localDate))) {
    return false;
  }

  if (entry.timeRanges.length > 0) {
    const minutes = timeToMinutes(zonedWallClock(start, slot.timezone));
    const covered = entry.timeRanges.some(
      (range) => minutes >= timeToMinutes(range.start) && minutes < timeToMinutes(range.end),
    );
    if (!covered) return false;
  }

  return true;
}
