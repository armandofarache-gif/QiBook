import type { AvailabilityRule } from '../clinic/entities';
import type { ResolvedHoliday } from '../clinic/holidays/holiday.service';
import type { Appointment } from './entities';
import { computeDaySlots, type DaySlotParams } from './slot-computation';

const DATE = '2026-08-03'; // Monday (dayOfWeek = 1)

function rule(partial: Partial<AvailabilityRule> = {}): AvailabilityRule {
  return {
    id: 'r1',
    practitionerId: 'p1',
    dayOfWeek: 1,
    startTime: '09:00',
    endTime: '12:00',
    maxConcurrent: 1,
    active: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    breaks: [],
    ...partial,
  };
}

function baseParams(overrides: Partial<DaySlotParams> = {}): DaySlotParams {
  return {
    date: DATE,
    timeZone: 'UTC',
    treatment: { durationMinutes: 60, bufferBeforeMinutes: 0, bufferAfterMinutes: 0 },
    rules: [rule()],
    blockedPeriods: [],
    existingAppointments: [],
    slotIntervalMinutes: 60,
    earliestStartMs: 0,
    ...overrides,
  };
}

function activeAppointment(startAt: string, endAt: string): Appointment {
  return {
    id: `a-${startAt}`,
    patientId: 'pat',
    practitionerId: 'p1',
    treatmentTypeId: 't1',
    startAt,
    endAt,
    blockStartAt: startAt,
    blockEndAt: endAt,
    timezone: 'UTC',
    status: 'confirmed',
    source: 'patient_app',
    createdAt: startAt,
    updatedAt: startAt,
  };
}

describe('computeDaySlots', () => {
  it('generates hourly slots across an open window', () => {
    const slots = computeDaySlots(baseParams());
    expect(slots.map((s) => s.startAt)).toEqual([
      '2026-08-03T09:00:00.000Z',
      '2026-08-03T10:00:00.000Z',
      '2026-08-03T11:00:00.000Z',
    ]);
  });

  it('removes slots overlapping a break', () => {
    const slots = computeDaySlots(
      baseParams({
        rules: [
          rule({
            breaks: [{ id: 'b', availabilityRuleId: 'r1', startTime: '10:00', endTime: '11:00' }],
          }),
        ],
      }),
    );
    expect(slots.map((s) => s.startAt)).toEqual([
      '2026-08-03T09:00:00.000Z',
      '2026-08-03T11:00:00.000Z',
    ]);
  });

  it('excludes slots that collide with an existing appointment (maxConcurrent = 1)', () => {
    const slots = computeDaySlots(
      baseParams({
        existingAppointments: [
          activeAppointment('2026-08-03T09:00:00.000Z', '2026-08-03T10:00:00.000Z'),
        ],
      }),
    );
    expect(slots.map((s) => s.startAt)).toEqual([
      '2026-08-03T10:00:00.000Z',
      '2026-08-03T11:00:00.000Z',
    ]);
  });

  it('allows a concurrent booking when maxConcurrent = 2', () => {
    const slots = computeDaySlots(
      baseParams({
        rules: [rule({ maxConcurrent: 2 })],
        existingAppointments: [
          activeAppointment('2026-08-03T09:00:00.000Z', '2026-08-03T10:00:00.000Z'),
        ],
      }),
    );
    expect(slots.map((s) => s.startAt)).toContain('2026-08-03T09:00:00.000Z');
  });

  it('respects the earliest-start lead time', () => {
    const slots = computeDaySlots(
      baseParams({ earliestStartMs: new Date('2026-08-03T10:00:00.000Z').getTime() }),
    );
    expect(slots.map((s) => s.startAt)).toEqual([
      '2026-08-03T10:00:00.000Z',
      '2026-08-03T11:00:00.000Z',
    ]);
  });

  it('drops slots overlapping a blocked period (with buffers)', () => {
    const slots = computeDaySlots(
      baseParams({
        treatment: { durationMinutes: 60, bufferBeforeMinutes: 15, bufferAfterMinutes: 15 },
        blockedPeriods: [
          {
            id: 'bp',
            practitionerId: 'p1',
            title: 'Lunch',
            startAt: '2026-08-03T10:30:00.000Z',
            endAt: '2026-08-03T11:00:00.000Z',
            category: 'personal',
            createdAt: DATE,
            updatedAt: DATE,
          },
        ],
      }),
    );
    // 10:00 slot block window is 09:45-11:15, overlapping the block -> removed.
    expect(slots.map((s) => s.startAt)).not.toContain('2026-08-03T10:00:00.000Z');
  });

  it('returns no slots on a closed holiday', () => {
    const holiday: ResolvedHoliday = {
      id: 'h',
      date: DATE,
      nameHe: 'חג',
      type: 'religious',
      source: 'builtin',
      defaultBehavior: 'closed',
      effectiveBehavior: 'closed',
      createdAt: DATE,
    };
    expect(computeDaySlots(baseParams({ holiday }))).toHaveLength(0);
  });

  it('uses special holiday hours when configured', () => {
    const holiday: ResolvedHoliday = {
      id: 'h',
      date: DATE,
      nameHe: 'ערב חג',
      type: 'religious',
      source: 'builtin',
      defaultBehavior: 'special_hours',
      effectiveBehavior: 'special_hours',
      setting: {
        id: 's',
        holidayId: 'h',
        status: 'special_hours',
        customStartTime: '09:00',
        customEndTime: '10:00',
        updatedAt: DATE,
      },
      createdAt: DATE,
    };
    const slots = computeDaySlots(baseParams({ holiday }));
    expect(slots.map((s) => s.startAt)).toEqual(['2026-08-03T09:00:00.000Z']);
  });

  it('honors a closed availability exception', () => {
    const slots = computeDaySlots(
      baseParams({
        exception: {
          id: 'e',
          practitionerId: 'p1',
          date: DATE,
          isOpen: false,
          createdAt: DATE,
          updatedAt: DATE,
        },
      }),
    );
    expect(slots).toHaveLength(0);
  });

  it('honors custom hours from an availability exception', () => {
    const slots = computeDaySlots(
      baseParams({
        exception: {
          id: 'e',
          practitionerId: 'p1',
          date: DATE,
          isOpen: true,
          startTime: '11:00',
          endTime: '12:00',
          createdAt: DATE,
          updatedAt: DATE,
        },
      }),
    );
    expect(slots.map((s) => s.startAt)).toEqual(['2026-08-03T11:00:00.000Z']);
  });
});
