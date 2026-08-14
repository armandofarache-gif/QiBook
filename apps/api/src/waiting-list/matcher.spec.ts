import { matchesSlot, zonedWallClock } from './matcher';
import type { FreedSlot, WaitingListEntry } from './entities';

const TZ = 'Asia/Jerusalem';

function entry(overrides: Partial<WaitingListEntry> = {}): WaitingListEntry {
  const now = new Date().toISOString();
  return {
    id: 'e1',
    patientId: 'p1',
    treatmentTypeId: 't1',
    dateFrom: '2026-08-01',
    dateTo: '2026-08-31',
    daysOfWeek: [],
    timeRanges: [],
    status: 'active',
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

// 2026-08-10 is a Monday; 09:00 Asia/Jerusalem (UTC+3) == 06:00Z.
function slot(overrides: Partial<FreedSlot> = {}): FreedSlot {
  return {
    practitionerId: 'pr1',
    treatmentTypeId: 't1',
    startAt: '2026-08-10T06:00:00.000Z',
    endAt: '2026-08-10T07:00:00.000Z',
    timezone: TZ,
    ...overrides,
  };
}

describe('zonedWallClock', () => {
  it('returns local HH:mm honoring the timezone', () => {
    expect(zonedWallClock(new Date('2026-08-10T06:00:00.000Z'), TZ)).toBe('09:00');
  });
});

describe('matchesSlot', () => {
  it('matches when preferences are all open', () => {
    expect(matchesSlot(entry(), slot())).toBe(true);
  });

  it('rejects a different treatment', () => {
    expect(matchesSlot(entry(), slot({ treatmentTypeId: 'other' }))).toBe(false);
  });

  it('respects a specific practitioner preference', () => {
    expect(matchesSlot(entry({ practitionerId: 'pr1' }), slot())).toBe(true);
    expect(matchesSlot(entry({ practitionerId: 'pr2' }), slot())).toBe(false);
  });

  it('enforces the date window in local time', () => {
    expect(matchesSlot(entry({ dateFrom: '2026-08-11' }), slot())).toBe(false);
    expect(matchesSlot(entry({ dateTo: '2026-08-09' }), slot())).toBe(false);
  });

  it('enforces preferred days of week (Monday = 1)', () => {
    expect(matchesSlot(entry({ daysOfWeek: [1] }), slot())).toBe(true);
    expect(matchesSlot(entry({ daysOfWeek: [0, 2] }), slot())).toBe(false);
  });

  it('enforces preferred time ranges (end exclusive)', () => {
    expect(matchesSlot(entry({ timeRanges: [{ start: '08:00', end: '10:00' }] }), slot())).toBe(
      true,
    );
    expect(matchesSlot(entry({ timeRanges: [{ start: '10:00', end: '12:00' }] }), slot())).toBe(
      false,
    );
  });

  it('ignores non-active entries', () => {
    expect(matchesSlot(entry({ status: 'cancelled' }), slot())).toBe(false);
  });
});
