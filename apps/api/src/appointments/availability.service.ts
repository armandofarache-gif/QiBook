import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { AvailabilityException, AvailabilityRule } from '../clinic/entities';
import {
  AVAILABILITY_EXCEPTION_REPOSITORY,
  AVAILABILITY_RULE_REPOSITORY,
  BLOCKED_PERIOD_REPOSITORY,
  CLINIC_SETTINGS_REPOSITORY,
  TREATMENT_TYPE_REPOSITORY,
  type AvailabilityExceptionRepository,
  type AvailabilityRuleRepository,
  type BlockedPeriodRepository,
  type ClinicSettingsRepository,
  type TreatmentTypeRepository,
} from '../clinic/repositories';
import { HolidayService, type ResolvedHoliday } from '../clinic/holidays/holiday.service';
import { ACTIVE_APPOINTMENT_STATUSES } from './entities';
import { APPOINTMENT_REPOSITORY, type AppointmentRepository } from './repositories';
import { computeDaySlots, type Slot } from './slot-computation';
import { addDays, dayOfWeek, eachDate, utcToZonedDate } from './timezone';

export interface AvailabilityQuery {
  practitionerId: string;
  treatmentTypeId: string;
  from: string; // YYYY-MM-DD (local)
  to: string; // YYYY-MM-DD (local)
  /** Ignore this appointment when computing overlap (used for reschedule). */
  excludeAppointmentId?: string;
}

export interface DaySlots {
  date: string;
  slots: Slot[];
}

/** Computes bookable slots from availability rules, exceptions, holidays,
 * blocked periods, and existing appointments (spec §10). */
@Injectable()
export class AvailabilityService {
  constructor(
    @Inject(TREATMENT_TYPE_REPOSITORY)
    private readonly treatmentTypes: TreatmentTypeRepository,
    @Inject(AVAILABILITY_RULE_REPOSITORY)
    private readonly rules: AvailabilityRuleRepository,
    @Inject(AVAILABILITY_EXCEPTION_REPOSITORY)
    private readonly exceptions: AvailabilityExceptionRepository,
    @Inject(BLOCKED_PERIOD_REPOSITORY)
    private readonly blockedPeriods: BlockedPeriodRepository,
    @Inject(CLINIC_SETTINGS_REPOSITORY)
    private readonly settings: ClinicSettingsRepository,
    @Inject(APPOINTMENT_REPOSITORY)
    private readonly appointments: AppointmentRepository,
    private readonly holidays: HolidayService,
  ) {}

  /** Slots grouped by local date across the requested window. */
  async getSlots(query: AvailabilityQuery, now: Date = new Date()): Promise<DaySlots[]> {
    const treatment = await this.treatmentTypes.findById(query.treatmentTypeId);
    if (!treatment || !treatment.active || treatment.deletedAt) {
      throw new NotFoundException('Treatment type not found');
    }

    const settings = await this.settings.get();
    const timeZone = settings.timezone;
    const earliestStartMs = now.getTime() + settings.minBookingLeadMinutes * 60_000;
    const maxDate = addDays(utcToZonedDate(now, timeZone), settings.maxAdvanceDays);

    const from = query.from;
    const to = query.to < maxDate ? query.to : maxDate;
    if (to < from) return [];

    const [rules, exceptions, blocks, holidays, activeAppts] = await Promise.all([
      this.rules.listByPractitioner(query.practitionerId),
      this.exceptions.listByPractitioner(query.practitionerId),
      this.blockedPeriods.listByPractitioner(query.practitionerId),
      this.holidays.list(from, to),
      this.appointments.list({
        practitionerId: query.practitionerId,
        statuses: ACTIVE_APPOINTMENT_STATUSES,
      }),
    ]);

    const holidaysByDate = new Map<string, ResolvedHoliday>();
    for (const holiday of holidays) holidaysByDate.set(holiday.date, holiday);
    const exceptionsByDate = new Map<string, AvailabilityException>();
    for (const exception of exceptions) exceptionsByDate.set(exception.date, exception);

    const relevantAppts = query.excludeAppointmentId
      ? activeAppts.filter((appt) => appt.id !== query.excludeAppointmentId)
      : activeAppts;

    return eachDate(from, to).map((date) => ({
      date,
      slots: computeDaySlots({
        date,
        timeZone,
        treatment,
        rules: this.rulesForDate(rules, date),
        exception: exceptionsByDate.get(date),
        holiday: holidaysByDate.get(date),
        blockedPeriods: blocks,
        existingAppointments: relevantAppts,
        slotIntervalMinutes: settings.slotIntervalMinutes,
        earliestStartMs,
      }),
    }));
  }

  /** Dates within the window that have at least one bookable slot. */
  async getAvailableDates(query: AvailabilityQuery, now: Date = new Date()): Promise<string[]> {
    const days = await this.getSlots(query, now);
    return days.filter((day) => day.slots.length > 0).map((day) => day.date);
  }

  /**
   * Validate that a specific start instant is an offered slot for the given
   * treatment/practitioner. Returns the resolved slot or `undefined`.
   */
  async resolveSlot(
    query: {
      practitionerId: string;
      treatmentTypeId: string;
      startAt: string;
      excludeAppointmentId?: string;
    },
    now: Date = new Date(),
  ): Promise<Slot | undefined> {
    const settings = await this.settings.get();
    const date = utcToZonedDate(new Date(query.startAt), settings.timezone);
    const days = await this.getSlots({ ...query, from: date, to: date }, now);
    const startIso = new Date(query.startAt).toISOString();
    return days[0]?.slots.find((slot) => slot.startAt === startIso);
  }

  private rulesForDate(rules: AvailabilityRule[], date: string): AvailabilityRule[] {
    const weekday = dayOfWeek(date);
    return rules.filter(
      (rule) =>
        rule.active &&
        rule.dayOfWeek === weekday &&
        (!rule.effectiveFrom || rule.effectiveFrom <= date) &&
        (!rule.effectiveTo || rule.effectiveTo >= date),
    );
  }
}
