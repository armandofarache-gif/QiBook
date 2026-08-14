import type {
  AvailabilityException,
  AvailabilityRule,
  BlockedPeriod,
  TreatmentType,
} from '../clinic/entities';
import type { ResolvedHoliday } from '../clinic/holidays/holiday.service';
import type { Appointment } from './entities';
import { minutesToTime, timeToMinutes, zonedWallTimeToUtc } from './timezone';

/** A bookable slot expressed as UTC instants. */
export interface Slot {
  startAt: string;
  endAt: string;
  locationId?: string;
  maxConcurrent: number;
}

/** A continuous open window on a given day, in local minutes-since-midnight. */
interface Window {
  startMin: number;
  endMin: number;
  maxConcurrent: number;
  locationId?: string;
}

interface Interval {
  start: number; // epoch ms
  end: number; // epoch ms
}

export interface DaySlotParams {
  date: string; // YYYY-MM-DD (local)
  timeZone: string;
  treatment: Pick<TreatmentType, 'durationMinutes' | 'bufferBeforeMinutes' | 'bufferAfterMinutes'>;
  rules: AvailabilityRule[]; // rules already filtered to this weekday & active/effective
  exception?: AvailabilityException;
  holiday?: ResolvedHoliday;
  blockedPeriods: BlockedPeriod[]; // active blocks (instant ranges)
  existingAppointments: Appointment[]; // active appts for the practitioner
  slotIntervalMinutes: number;
  /** Earliest allowed booking instant (now + lead), as epoch ms. */
  earliestStartMs: number;
}

/** Subtract break intervals from [startMin, endMin], returning open sub-windows. */
function subtractBreaks(
  startMin: number,
  endMin: number,
  breaks: { startTime: string; endTime: string }[],
): Array<[number, number]> {
  let segments: Array<[number, number]> = [[startMin, endMin]];
  for (const brk of breaks) {
    const bStart = timeToMinutes(brk.startTime);
    const bEnd = timeToMinutes(brk.endTime);
    const next: Array<[number, number]> = [];
    for (const [segStart, segEnd] of segments) {
      if (bEnd <= segStart || bStart >= segEnd) {
        next.push([segStart, segEnd]);
        continue;
      }
      if (bStart > segStart) next.push([segStart, bStart]);
      if (bEnd < segEnd) next.push([bEnd, segEnd]);
    }
    segments = next;
  }
  return segments;
}

/** Resolve the day's open windows from exceptions, holidays, and weekly rules. */
function resolveWindows(params: DaySlotParams): Window[] {
  const { exception, holiday, rules } = params;

  const ruleWindows = (): Window[] =>
    rules.map((rule) => ({
      startMin: timeToMinutes(rule.startTime),
      endMin: timeToMinutes(rule.endTime),
      maxConcurrent: rule.maxConcurrent,
      locationId: rule.locationId,
    }));

  if (exception) {
    if (!exception.isOpen) return [];
    if (exception.startTime && exception.endTime) {
      return [
        {
          startMin: timeToMinutes(exception.startTime),
          endMin: timeToMinutes(exception.endTime),
          maxConcurrent: 1,
          locationId: exception.locationId,
        },
      ];
    }
    return ruleWindows();
  }

  if (holiday) {
    if (holiday.effectiveBehavior === 'closed') return [];
    if (
      holiday.effectiveBehavior === 'special_hours' &&
      holiday.setting?.customStartTime &&
      holiday.setting?.customEndTime
    ) {
      return [
        {
          startMin: timeToMinutes(holiday.setting.customStartTime),
          endMin: timeToMinutes(holiday.setting.customEndTime),
          maxConcurrent: 1,
        },
      ];
    }
    // open_as_usual / not_configured -> fall through to weekly rules.
  }

  return ruleWindows();
}

/** Breaks that apply to a window (from the rule that produced it, if any). */
function breaksForWindow(window: Window, rules: AvailabilityRule[]): AvailabilityRule['breaks'] {
  const rule = rules.find(
    (r) =>
      timeToMinutes(r.startTime) === window.startMin && timeToMinutes(r.endTime) === window.endMin,
  );
  return rule?.breaks ?? [];
}

/** Compute bookable slots for a single local date. */
export function computeDaySlots(params: DaySlotParams): Slot[] {
  const windows = resolveWindows(params);
  if (windows.length === 0) return [];

  const { treatment, slotIntervalMinutes, timeZone, date } = params;
  const durationMs = treatment.durationMinutes * 60_000;
  const bufferBeforeMs = treatment.bufferBeforeMinutes * 60_000;
  const bufferAfterMs = treatment.bufferAfterMinutes * 60_000;

  // Precompute busy intervals (block windows of existing appts + blocked periods).
  const apptBusy: Array<Interval & { count: 1 }> = params.existingAppointments.map((a) => ({
    start: new Date(a.blockStartAt).getTime(),
    end: new Date(a.blockEndAt).getTime(),
    count: 1,
  }));
  const blockedBusy: Interval[] = params.blockedPeriods.map((b) => ({
    start: new Date(b.startAt).getTime(),
    end: new Date(b.endAt).getTime(),
  }));

  const slots: Slot[] = [];
  const seen = new Set<string>();

  for (const window of windows) {
    const breaks = breaksForWindow(window, params.rules);
    const segments = subtractBreaks(window.startMin, window.endMin, breaks);

    for (const [segStart, segEnd] of segments) {
      for (
        let startMin = segStart;
        startMin + treatment.durationMinutes <= segEnd;
        startMin += slotIntervalMinutes
      ) {
        const startAt = zonedWallTimeToUtc(date, minutesToTime(startMin), timeZone);
        const startMs = startAt.getTime();
        const endMs = startMs + durationMs;
        const blockStart = startMs - bufferBeforeMs;
        const blockEnd = endMs + bufferAfterMs;

        if (startMs < params.earliestStartMs) continue;

        // Blocked periods forbid the slot entirely.
        const blocked = blockedBusy.some((b) => blockStart < b.end && b.start < blockEnd);
        if (blocked) continue;

        // Concurrency: appointments whose block window overlaps this one.
        const concurrent = apptBusy.filter((b) => blockStart < b.end && b.start < blockEnd).length;
        if (concurrent >= window.maxConcurrent) continue;

        const iso = new Date(startMs).toISOString();
        if (seen.has(iso)) continue;
        seen.add(iso);
        slots.push({
          startAt: iso,
          endAt: new Date(endMs).toISOString(),
          locationId: window.locationId,
          maxConcurrent: window.maxConcurrent,
        });
      }
    }
  }

  slots.sort((a, b) => a.startAt.localeCompare(b.startAt));
  return slots;
}
