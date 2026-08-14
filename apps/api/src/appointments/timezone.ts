/**
 * Timezone helpers for slot computation. Availability is configured in the
 * clinic's local wall-clock time (e.g. Asia/Jerusalem), while appointments are
 * stored as UTC instants. These helpers convert between the two, honoring DST.
 */

/** Milliseconds the given IANA zone is offset from UTC at `instant` (zone - UTC). */
export function timeZoneOffsetMs(timeZone: string, instant: Date): number {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const parts = dtf.formatToParts(instant);
  const map: Record<string, number> = {};
  for (const part of parts) {
    if (part.type !== 'literal') map[part.type] = Number(part.value);
  }
  const asUtc = Date.UTC(map.year, map.month - 1, map.day, map.hour, map.minute, map.second);
  return asUtc - instant.getTime();
}

/**
 * Convert a local wall-clock date + time ("YYYY-MM-DD", "HH:mm") in `timeZone`
 * to the corresponding UTC instant. Resolves the offset iteratively to remain
 * correct across DST transitions.
 */
export function zonedWallTimeToUtc(date: string, time: string, timeZone: string): Date {
  const [year, month, day] = date.split('-').map(Number);
  const [hour, minute] = time.split(':').map(Number);
  const naiveUtc = Date.UTC(year, month - 1, day, hour, minute);
  let offset = timeZoneOffsetMs(timeZone, new Date(naiveUtc));
  // Re-evaluate once with the corrected instant to settle DST edges.
  offset = timeZoneOffsetMs(timeZone, new Date(naiveUtc - offset));
  return new Date(naiveUtc - offset);
}

/** Local calendar date ("YYYY-MM-DD") for a UTC instant in `timeZone`. */
export function utcToZonedDate(instant: Date, timeZone: string): string {
  const dtf = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return dtf.format(instant); // en-CA yields YYYY-MM-DD
}

/** Day of week (0 = Sunday .. 6 = Saturday) for a "YYYY-MM-DD" date. */
export function dayOfWeek(date: string): number {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

/** Add whole days to a "YYYY-MM-DD" date, returning a new "YYYY-MM-DD". */
export function addDays(date: string, days: number): string {
  const [year, month, day] = date.split('-').map(Number);
  const next = new Date(Date.UTC(year, month - 1, day + days));
  return next.toISOString().slice(0, 10);
}

/** Inclusive list of "YYYY-MM-DD" dates between `from` and `to`. */
export function eachDate(from: string, to: string): string[] {
  const dates: string[] = [];
  let cursor = from;
  while (cursor <= to) {
    dates.push(cursor);
    cursor = addDays(cursor, 1);
  }
  return dates;
}

/** "HH:mm" -> minutes since local midnight. */
export function timeToMinutes(time: string): number {
  const [hour, minute] = time.split(':').map(Number);
  return hour * 60 + minute;
}

/** minutes since local midnight -> "HH:mm". */
export function minutesToTime(minutes: number): string {
  const hour = Math.floor(minutes / 60);
  const minute = minutes % 60;
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}
