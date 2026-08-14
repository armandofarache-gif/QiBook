import { Injectable, NotFoundException } from '@nestjs/common';
import type {
  AvailabilityException,
  AvailabilityRule,
  BlockedPeriod,
  ClinicHolidaySetting,
  ClinicLocation,
  ClinicSettings,
  Holiday,
  Practitioner,
  TreatmentType,
} from '../entities';
import type {
  AvailabilityExceptionRepository,
  AvailabilityRuleRepository,
  BlockedPeriodRepository,
  ClinicLocationRepository,
  ClinicSettingsRepository,
  HolidayRepository,
  PractitionerRepository,
  TreatmentTypeRepository,
} from '../repositories';

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

@Injectable()
export class InMemoryTreatmentTypeRepository implements TreatmentTypeRepository {
  private readonly store = new Map<string, TreatmentType>();

  async list(options?: { includeDeleted?: boolean }): Promise<TreatmentType[]> {
    const rows = [...this.store.values()].filter((t) => options?.includeDeleted || !t.deletedAt);
    return rows.map(clone);
  }

  async findById(id: string): Promise<TreatmentType | undefined> {
    const row = this.store.get(id);
    return row ? clone(row) : undefined;
  }

  async create(treatmentType: TreatmentType): Promise<TreatmentType> {
    this.store.set(treatmentType.id, clone(treatmentType));
    return clone(treatmentType);
  }

  async update(id: string, patch: Partial<TreatmentType>): Promise<TreatmentType> {
    const existing = this.store.get(id);
    if (!existing) throw new NotFoundException('Treatment type not found');
    const updated = { ...existing, ...patch, id };
    this.store.set(id, updated);
    return clone(updated);
  }
}

@Injectable()
export class InMemoryClinicLocationRepository implements ClinicLocationRepository {
  private readonly store = new Map<string, ClinicLocation>();

  async list(options?: { includeInactive?: boolean }): Promise<ClinicLocation[]> {
    const rows = [...this.store.values()].filter((l) => options?.includeInactive || l.active);
    return rows.map(clone);
  }

  async findById(id: string): Promise<ClinicLocation | undefined> {
    const row = this.store.get(id);
    return row ? clone(row) : undefined;
  }

  async create(location: ClinicLocation): Promise<ClinicLocation> {
    this.store.set(location.id, clone(location));
    return clone(location);
  }

  async update(id: string, patch: Partial<ClinicLocation>): Promise<ClinicLocation> {
    const existing = this.store.get(id);
    if (!existing) throw new NotFoundException('Location not found');
    const updated = { ...existing, ...patch, id };
    this.store.set(id, updated);
    return clone(updated);
  }
}

@Injectable()
export class InMemoryPractitionerRepository implements PractitionerRepository {
  private readonly store = new Map<string, Practitioner>();

  async list(options?: { includeInactive?: boolean }): Promise<Practitioner[]> {
    const rows = [...this.store.values()].filter((p) => options?.includeInactive || p.active);
    return rows.map(clone);
  }

  async findById(id: string): Promise<Practitioner | undefined> {
    const row = this.store.get(id);
    return row ? clone(row) : undefined;
  }

  async create(practitioner: Practitioner): Promise<Practitioner> {
    this.store.set(practitioner.id, clone(practitioner));
    return clone(practitioner);
  }

  async update(id: string, patch: Partial<Practitioner>): Promise<Practitioner> {
    const existing = this.store.get(id);
    if (!existing) throw new NotFoundException('Practitioner not found');
    const updated = { ...existing, ...patch, id };
    this.store.set(id, updated);
    return clone(updated);
  }
}

@Injectable()
export class InMemoryAvailabilityRuleRepository implements AvailabilityRuleRepository {
  private readonly store = new Map<string, AvailabilityRule>();

  async listByPractitioner(practitionerId: string): Promise<AvailabilityRule[]> {
    return [...this.store.values()].filter((r) => r.practitionerId === practitionerId).map(clone);
  }

  async findById(id: string): Promise<AvailabilityRule | undefined> {
    const row = this.store.get(id);
    return row ? clone(row) : undefined;
  }

  async create(rule: AvailabilityRule): Promise<AvailabilityRule> {
    this.store.set(rule.id, clone(rule));
    return clone(rule);
  }

  async update(id: string, patch: Partial<AvailabilityRule>): Promise<AvailabilityRule> {
    const existing = this.store.get(id);
    if (!existing) throw new NotFoundException('Availability rule not found');
    const updated = { ...existing, ...patch, id };
    this.store.set(id, updated);
    return clone(updated);
  }

  async remove(id: string): Promise<void> {
    this.store.delete(id);
  }
}

@Injectable()
export class InMemoryAvailabilityExceptionRepository implements AvailabilityExceptionRepository {
  private readonly store = new Map<string, AvailabilityException>();

  async listByPractitioner(practitionerId: string): Promise<AvailabilityException[]> {
    return [...this.store.values()].filter((e) => e.practitionerId === practitionerId).map(clone);
  }

  async findById(id: string): Promise<AvailabilityException | undefined> {
    const row = this.store.get(id);
    return row ? clone(row) : undefined;
  }

  async upsert(exception: AvailabilityException): Promise<AvailabilityException> {
    const existing = [...this.store.values()].find(
      (e) => e.practitionerId === exception.practitionerId && e.date === exception.date,
    );
    const id = existing?.id ?? exception.id;
    const merged = { ...exception, id };
    this.store.set(id, clone(merged));
    return clone(merged);
  }

  async remove(id: string): Promise<void> {
    this.store.delete(id);
  }
}

@Injectable()
export class InMemoryBlockedPeriodRepository implements BlockedPeriodRepository {
  private readonly store = new Map<string, BlockedPeriod>();

  async listByPractitioner(practitionerId: string): Promise<BlockedPeriod[]> {
    return [...this.store.values()].filter((b) => b.practitionerId === practitionerId).map(clone);
  }

  async findById(id: string): Promise<BlockedPeriod | undefined> {
    const row = this.store.get(id);
    return row ? clone(row) : undefined;
  }

  async create(period: BlockedPeriod): Promise<BlockedPeriod> {
    this.store.set(period.id, clone(period));
    return clone(period);
  }

  async update(id: string, patch: Partial<BlockedPeriod>): Promise<BlockedPeriod> {
    const existing = this.store.get(id);
    if (!existing) throw new NotFoundException('Blocked period not found');
    const updated = { ...existing, ...patch, id };
    this.store.set(id, updated);
    return clone(updated);
  }

  async remove(id: string): Promise<void> {
    this.store.delete(id);
  }
}

@Injectable()
export class InMemoryHolidayRepository implements HolidayRepository {
  private readonly holidays = new Map<string, Holiday>();
  private readonly settings = new Map<string, ClinicHolidaySetting>();

  async list(options?: { from?: string; to?: string }): Promise<Holiday[]> {
    return [...this.holidays.values()]
      .filter(
        (h) => (!options?.from || h.date >= options.from) && (!options?.to || h.date <= options.to),
      )
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((h) => this.withSetting(h));
  }

  async findById(id: string): Promise<Holiday | undefined> {
    const row = this.holidays.get(id);
    return row ? this.withSetting(row) : undefined;
  }

  async create(holiday: Holiday): Promise<Holiday> {
    this.holidays.set(holiday.id, clone(holiday));
    return this.withSetting(holiday);
  }

  async upsertSetting(setting: ClinicHolidaySetting): Promise<ClinicHolidaySetting> {
    this.settings.set(setting.holidayId, clone(setting));
    return clone(setting);
  }

  private withSetting(holiday: Holiday): Holiday {
    const setting = this.settings.get(holiday.id);
    return clone({ ...holiday, setting });
  }
}

@Injectable()
export class InMemoryClinicSettingsRepository implements ClinicSettingsRepository {
  private settings: ClinicSettings | undefined;

  async get(): Promise<ClinicSettings> {
    if (!this.settings) {
      const now = new Date().toISOString();
      this.settings = {
        id: 'clinic',
        name: '',
        timezone: 'Asia/Jerusalem',
        defaultLanguage: 'he',
        minBookingLeadMinutes: 120,
        maxAdvanceDays: 60,
        minCancelHours: 24,
        minRescheduleHours: 24,
        slotIntervalMinutes: 15,
        createdAt: now,
        updatedAt: now,
      };
    }
    return clone(this.settings);
  }

  async update(patch: Partial<ClinicSettings>): Promise<ClinicSettings> {
    const current = await this.get();
    this.settings = { ...current, ...patch, id: current.id, updatedAt: new Date().toISOString() };
    return clone(this.settings);
  }
}
