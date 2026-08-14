import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  dateOnlyOrNull,
  dateOnlyOrUndef,
  dateOnlyToDate,
  dateToDateOnly,
  isoOrUndef,
} from '../../prisma/time';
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

const CLINIC_SETTINGS_ID = 'clinic';

@Injectable()
export class PrismaTreatmentTypeRepository implements TreatmentTypeRepository {
  constructor(private readonly prisma: PrismaService) {}

  async list(options?: { includeDeleted?: boolean }): Promise<TreatmentType[]> {
    const rows = await this.prisma.treatmentType.findMany({
      where: options?.includeDeleted ? {} : { deletedAt: null },
      orderBy: { name: 'asc' },
    });
    return rows.map((r) => this.toEntity(r));
  }

  async findById(id: string): Promise<TreatmentType | undefined> {
    const row = await this.prisma.treatmentType.findUnique({ where: { id } });
    return row ? this.toEntity(row) : undefined;
  }

  async create(t: TreatmentType): Promise<TreatmentType> {
    const row = await this.prisma.treatmentType.create({
      data: {
        id: t.id,
        name: t.name,
        description: t.description ?? null,
        durationMinutes: t.durationMinutes,
        bufferBeforeMinutes: t.bufferBeforeMinutes,
        bufferAfterMinutes: t.bufferAfterMinutes,
        price: t.price !== undefined ? new Prisma.Decimal(t.price) : null,
        currency: t.currency ?? null,
        active: t.active,
        bookableOnline: t.bookableOnline,
        requiresManualApproval: t.requiresManualApproval,
        newPatientsOnly: t.newPatientsOnly,
        returningPatientsOnly: t.returningPatientsOnly,
        calendarColor: t.calendarColor ?? null,
        maxDailyCapacity: t.maxDailyCapacity ?? null,
        locationId: t.locationId ?? null,
        createdAt: new Date(t.createdAt),
        updatedAt: new Date(t.updatedAt),
        deletedAt: t.deletedAt ? new Date(t.deletedAt) : null,
      },
    });
    return this.toEntity(row);
  }

  async update(id: string, patch: Partial<TreatmentType>): Promise<TreatmentType> {
    const data: Prisma.TreatmentTypeUpdateInput = {};
    if (patch.name !== undefined) data.name = patch.name;
    if ('description' in patch) data.description = patch.description ?? null;
    if (patch.durationMinutes !== undefined) data.durationMinutes = patch.durationMinutes;
    if (patch.bufferBeforeMinutes !== undefined) {
      data.bufferBeforeMinutes = patch.bufferBeforeMinutes;
    }
    if (patch.bufferAfterMinutes !== undefined) data.bufferAfterMinutes = patch.bufferAfterMinutes;
    if ('price' in patch) {
      data.price = patch.price !== undefined ? new Prisma.Decimal(patch.price) : null;
    }
    if ('currency' in patch) data.currency = patch.currency ?? null;
    if (patch.active !== undefined) data.active = patch.active;
    if (patch.bookableOnline !== undefined) data.bookableOnline = patch.bookableOnline;
    if (patch.requiresManualApproval !== undefined) {
      data.requiresManualApproval = patch.requiresManualApproval;
    }
    if (patch.newPatientsOnly !== undefined) data.newPatientsOnly = patch.newPatientsOnly;
    if (patch.returningPatientsOnly !== undefined) {
      data.returningPatientsOnly = patch.returningPatientsOnly;
    }
    if ('calendarColor' in patch) data.calendarColor = patch.calendarColor ?? null;
    if ('maxDailyCapacity' in patch) data.maxDailyCapacity = patch.maxDailyCapacity ?? null;
    if ('locationId' in patch) {
      data.location = patch.locationId
        ? { connect: { id: patch.locationId } }
        : { disconnect: true };
    }
    if ('deletedAt' in patch) data.deletedAt = patch.deletedAt ? new Date(patch.deletedAt) : null;
    const row = await this.prisma.treatmentType.update({ where: { id }, data });
    return this.toEntity(row);
  }

  private toEntity(row: {
    id: string;
    name: string;
    description: string | null;
    durationMinutes: number;
    bufferBeforeMinutes: number;
    bufferAfterMinutes: number;
    price: Prisma.Decimal | null;
    currency: string | null;
    active: boolean;
    bookableOnline: boolean;
    requiresManualApproval: boolean;
    newPatientsOnly: boolean;
    returningPatientsOnly: boolean;
    calendarColor: string | null;
    maxDailyCapacity: number | null;
    locationId: string | null;
    createdAt: Date;
    updatedAt: Date;
    deletedAt: Date | null;
  }): TreatmentType {
    return {
      id: row.id,
      name: row.name,
      description: row.description ?? undefined,
      durationMinutes: row.durationMinutes,
      bufferBeforeMinutes: row.bufferBeforeMinutes,
      bufferAfterMinutes: row.bufferAfterMinutes,
      price: row.price ? row.price.toNumber() : undefined,
      currency: row.currency ?? undefined,
      active: row.active,
      bookableOnline: row.bookableOnline,
      requiresManualApproval: row.requiresManualApproval,
      newPatientsOnly: row.newPatientsOnly,
      returningPatientsOnly: row.returningPatientsOnly,
      calendarColor: row.calendarColor ?? undefined,
      maxDailyCapacity: row.maxDailyCapacity ?? undefined,
      locationId: row.locationId ?? undefined,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
      deletedAt: isoOrUndef(row.deletedAt),
    };
  }
}

@Injectable()
export class PrismaClinicLocationRepository implements ClinicLocationRepository {
  constructor(private readonly prisma: PrismaService) {}

  async list(options?: { includeInactive?: boolean }): Promise<ClinicLocation[]> {
    const rows = await this.prisma.clinicLocation.findMany({
      where: options?.includeInactive ? {} : { active: true },
      orderBy: { name: 'asc' },
    });
    return rows.map((r) => this.toEntity(r));
  }

  async findById(id: string): Promise<ClinicLocation | undefined> {
    const row = await this.prisma.clinicLocation.findUnique({ where: { id } });
    return row ? this.toEntity(row) : undefined;
  }

  async create(location: ClinicLocation): Promise<ClinicLocation> {
    const row = await this.prisma.clinicLocation.create({
      data: {
        id: location.id,
        name: location.name,
        address: location.address ?? null,
        navigationUrl: location.navigationUrl ?? null,
        phone: location.phone ?? null,
        active: location.active,
        createdAt: new Date(location.createdAt),
        updatedAt: new Date(location.updatedAt),
      },
    });
    return this.toEntity(row);
  }

  async update(id: string, patch: Partial<ClinicLocation>): Promise<ClinicLocation> {
    const data: Prisma.ClinicLocationUpdateInput = {};
    if (patch.name !== undefined) data.name = patch.name;
    if ('address' in patch) data.address = patch.address ?? null;
    if ('navigationUrl' in patch) data.navigationUrl = patch.navigationUrl ?? null;
    if ('phone' in patch) data.phone = patch.phone ?? null;
    if (patch.active !== undefined) data.active = patch.active;
    const row = await this.prisma.clinicLocation.update({ where: { id }, data });
    return this.toEntity(row);
  }

  private toEntity(row: {
    id: string;
    name: string;
    address: string | null;
    navigationUrl: string | null;
    phone: string | null;
    active: boolean;
    createdAt: Date;
    updatedAt: Date;
  }): ClinicLocation {
    return {
      id: row.id,
      name: row.name,
      address: row.address ?? undefined,
      navigationUrl: row.navigationUrl ?? undefined,
      phone: row.phone ?? undefined,
      active: row.active,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }
}

@Injectable()
export class PrismaPractitionerRepository implements PractitionerRepository {
  constructor(private readonly prisma: PrismaService) {}

  async list(options?: { includeInactive?: boolean }): Promise<Practitioner[]> {
    const rows = await this.prisma.practitioner.findMany({
      where: options?.includeInactive ? {} : { active: true },
      orderBy: { displayName: 'asc' },
    });
    return rows.map((r) => this.toEntity(r));
  }

  async findById(id: string): Promise<Practitioner | undefined> {
    const row = await this.prisma.practitioner.findUnique({ where: { id } });
    return row ? this.toEntity(row) : undefined;
  }

  async create(practitioner: Practitioner): Promise<Practitioner> {
    const row = await this.prisma.practitioner.create({
      data: {
        id: practitioner.id,
        userId: practitioner.userId ?? null,
        displayName: practitioner.displayName,
        timezone: practitioner.timezone,
        active: practitioner.active,
        createdAt: new Date(practitioner.createdAt),
        updatedAt: new Date(practitioner.updatedAt),
      },
    });
    return this.toEntity(row);
  }

  async update(id: string, patch: Partial<Practitioner>): Promise<Practitioner> {
    const data: Prisma.PractitionerUpdateInput = {};
    if (patch.displayName !== undefined) data.displayName = patch.displayName;
    if (patch.timezone !== undefined) data.timezone = patch.timezone;
    if (patch.active !== undefined) data.active = patch.active;
    const row = await this.prisma.practitioner.update({ where: { id }, data });
    return this.toEntity(row);
  }

  private toEntity(row: {
    id: string;
    userId: string | null;
    displayName: string;
    timezone: string;
    active: boolean;
    createdAt: Date;
    updatedAt: Date;
  }): Practitioner {
    return {
      id: row.id,
      userId: row.userId ?? undefined,
      displayName: row.displayName,
      timezone: row.timezone,
      active: row.active,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }
}

type AvailabilityRuleRow = Prisma.AvailabilityRuleGetPayload<{ include: { breaks: true } }>;

@Injectable()
export class PrismaAvailabilityRuleRepository implements AvailabilityRuleRepository {
  constructor(private readonly prisma: PrismaService) {}

  async listByPractitioner(practitionerId: string): Promise<AvailabilityRule[]> {
    const rows = await this.prisma.availabilityRule.findMany({
      where: { practitionerId },
      include: { breaks: true },
      orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
    });
    return rows.map((r) => this.toEntity(r));
  }

  async findById(id: string): Promise<AvailabilityRule | undefined> {
    const row = await this.prisma.availabilityRule.findUnique({
      where: { id },
      include: { breaks: true },
    });
    return row ? this.toEntity(row) : undefined;
  }

  async create(rule: AvailabilityRule): Promise<AvailabilityRule> {
    const row = await this.prisma.availabilityRule.create({
      data: {
        id: rule.id,
        practitionerId: rule.practitionerId,
        dayOfWeek: rule.dayOfWeek,
        startTime: rule.startTime,
        endTime: rule.endTime,
        locationId: rule.locationId ?? null,
        maxConcurrent: rule.maxConcurrent,
        effectiveFrom: dateOnlyOrNull(rule.effectiveFrom),
        effectiveTo: dateOnlyOrNull(rule.effectiveTo),
        active: rule.active,
        createdAt: new Date(rule.createdAt),
        updatedAt: new Date(rule.updatedAt),
        breaks: {
          create: rule.breaks.map((b) => ({
            id: b.id,
            startTime: b.startTime,
            endTime: b.endTime,
          })),
        },
      },
      include: { breaks: true },
    });
    return this.toEntity(row);
  }

  async update(id: string, patch: Partial<AvailabilityRule>): Promise<AvailabilityRule> {
    const data: Prisma.AvailabilityRuleUpdateInput = {};
    if (patch.dayOfWeek !== undefined) data.dayOfWeek = patch.dayOfWeek;
    if (patch.startTime !== undefined) data.startTime = patch.startTime;
    if (patch.endTime !== undefined) data.endTime = patch.endTime;
    if ('locationId' in patch) {
      data.location = patch.locationId
        ? { connect: { id: patch.locationId } }
        : { disconnect: true };
    }
    if (patch.maxConcurrent !== undefined) data.maxConcurrent = patch.maxConcurrent;
    if ('effectiveFrom' in patch) data.effectiveFrom = dateOnlyOrNull(patch.effectiveFrom);
    if ('effectiveTo' in patch) data.effectiveTo = dateOnlyOrNull(patch.effectiveTo);
    if (patch.active !== undefined) data.active = patch.active;
    if (patch.breaks) {
      data.breaks = {
        deleteMany: {},
        create: patch.breaks.map((b) => ({
          id: b.id,
          startTime: b.startTime,
          endTime: b.endTime,
        })),
      };
    }
    const row = await this.prisma.availabilityRule.update({
      where: { id },
      data,
      include: { breaks: true },
    });
    return this.toEntity(row);
  }

  async remove(id: string): Promise<void> {
    await this.prisma.availabilityRule.delete({ where: { id } });
  }

  private toEntity(row: AvailabilityRuleRow): AvailabilityRule {
    return {
      id: row.id,
      practitionerId: row.practitionerId,
      dayOfWeek: row.dayOfWeek,
      startTime: row.startTime,
      endTime: row.endTime,
      locationId: row.locationId ?? undefined,
      maxConcurrent: row.maxConcurrent,
      effectiveFrom: dateOnlyOrUndef(row.effectiveFrom),
      effectiveTo: dateOnlyOrUndef(row.effectiveTo),
      active: row.active,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
      breaks: row.breaks.map((b) => ({
        id: b.id,
        availabilityRuleId: b.availabilityRuleId,
        startTime: b.startTime,
        endTime: b.endTime,
      })),
    };
  }
}

@Injectable()
export class PrismaAvailabilityExceptionRepository implements AvailabilityExceptionRepository {
  constructor(private readonly prisma: PrismaService) {}

  async listByPractitioner(practitionerId: string): Promise<AvailabilityException[]> {
    const rows = await this.prisma.availabilityException.findMany({
      where: { practitionerId },
      orderBy: { date: 'asc' },
    });
    return rows.map((r) => this.toEntity(r));
  }

  async findById(id: string): Promise<AvailabilityException | undefined> {
    const row = await this.prisma.availabilityException.findUnique({ where: { id } });
    return row ? this.toEntity(row) : undefined;
  }

  async upsert(exception: AvailabilityException): Promise<AvailabilityException> {
    const row = await this.prisma.availabilityException.upsert({
      where: {
        practitionerId_date: {
          practitionerId: exception.practitionerId,
          date: dateOnlyToDate(exception.date),
        },
      },
      create: {
        id: exception.id,
        practitionerId: exception.practitionerId,
        date: dateOnlyToDate(exception.date),
        isOpen: exception.isOpen,
        startTime: exception.startTime ?? null,
        endTime: exception.endTime ?? null,
        locationId: exception.locationId ?? null,
        reason: exception.reason ?? null,
        createdAt: new Date(exception.createdAt),
        updatedAt: new Date(exception.updatedAt),
      },
      update: {
        isOpen: exception.isOpen,
        startTime: exception.startTime ?? null,
        endTime: exception.endTime ?? null,
        locationId: exception.locationId ?? null,
        reason: exception.reason ?? null,
        updatedAt: new Date(exception.updatedAt),
      },
    });
    return this.toEntity(row);
  }

  async remove(id: string): Promise<void> {
    await this.prisma.availabilityException.delete({ where: { id } });
  }

  private toEntity(row: {
    id: string;
    practitionerId: string;
    date: Date;
    isOpen: boolean;
    startTime: string | null;
    endTime: string | null;
    locationId: string | null;
    reason: string | null;
    createdAt: Date;
    updatedAt: Date;
  }): AvailabilityException {
    return {
      id: row.id,
      practitionerId: row.practitionerId,
      date: dateToDateOnly(row.date),
      isOpen: row.isOpen,
      startTime: row.startTime ?? undefined,
      endTime: row.endTime ?? undefined,
      locationId: row.locationId ?? undefined,
      reason: row.reason ?? undefined,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }
}

@Injectable()
export class PrismaBlockedPeriodRepository implements BlockedPeriodRepository {
  constructor(private readonly prisma: PrismaService) {}

  async listByPractitioner(practitionerId: string): Promise<BlockedPeriod[]> {
    const rows = await this.prisma.blockedPeriod.findMany({
      where: { practitionerId },
      orderBy: { startAt: 'asc' },
    });
    return rows.map((r) => this.toEntity(r));
  }

  async findById(id: string): Promise<BlockedPeriod | undefined> {
    const row = await this.prisma.blockedPeriod.findUnique({ where: { id } });
    return row ? this.toEntity(row) : undefined;
  }

  async create(period: BlockedPeriod): Promise<BlockedPeriod> {
    const row = await this.prisma.blockedPeriod.create({
      data: {
        id: period.id,
        practitionerId: period.practitionerId,
        title: period.title,
        startAt: new Date(period.startAt),
        endAt: new Date(period.endAt),
        category: period.category,
        internalReason: period.internalReason ?? null,
        publicReason: period.publicReason ?? null,
        recurrenceRule: period.recurrenceRule ?? null,
        createdById: period.createdById ?? null,
        createdAt: new Date(period.createdAt),
        updatedAt: new Date(period.updatedAt),
      },
    });
    return this.toEntity(row);
  }

  async update(id: string, patch: Partial<BlockedPeriod>): Promise<BlockedPeriod> {
    const data: Prisma.BlockedPeriodUpdateInput = {};
    if (patch.title !== undefined) data.title = patch.title;
    if (patch.startAt !== undefined) data.startAt = new Date(patch.startAt);
    if (patch.endAt !== undefined) data.endAt = new Date(patch.endAt);
    if (patch.category !== undefined) data.category = patch.category;
    if ('internalReason' in patch) data.internalReason = patch.internalReason ?? null;
    if ('publicReason' in patch) data.publicReason = patch.publicReason ?? null;
    if ('recurrenceRule' in patch) data.recurrenceRule = patch.recurrenceRule ?? null;
    const row = await this.prisma.blockedPeriod.update({ where: { id }, data });
    return this.toEntity(row);
  }

  async remove(id: string): Promise<void> {
    await this.prisma.blockedPeriod.delete({ where: { id } });
  }

  private toEntity(row: {
    id: string;
    practitionerId: string;
    title: string;
    startAt: Date;
    endAt: Date;
    category: BlockedPeriod['category'];
    internalReason: string | null;
    publicReason: string | null;
    recurrenceRule: string | null;
    createdById: string | null;
    createdAt: Date;
    updatedAt: Date;
  }): BlockedPeriod {
    return {
      id: row.id,
      practitionerId: row.practitionerId,
      title: row.title,
      startAt: row.startAt.toISOString(),
      endAt: row.endAt.toISOString(),
      category: row.category,
      internalReason: row.internalReason ?? undefined,
      publicReason: row.publicReason ?? undefined,
      recurrenceRule: row.recurrenceRule ?? undefined,
      createdById: row.createdById ?? undefined,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }
}

type HolidayRow = Prisma.HolidayGetPayload<{ include: { setting: true } }>;

@Injectable()
export class PrismaHolidayRepository implements HolidayRepository {
  constructor(private readonly prisma: PrismaService) {}

  async list(options?: { from?: string; to?: string }): Promise<Holiday[]> {
    const where: Prisma.HolidayWhereInput = {};
    if (options?.from || options?.to) {
      where.date = {
        ...(options.from ? { gte: dateOnlyToDate(options.from) } : {}),
        ...(options.to ? { lte: dateOnlyToDate(options.to) } : {}),
      };
    }
    const rows = await this.prisma.holiday.findMany({
      where,
      include: { setting: true },
      orderBy: { date: 'asc' },
    });
    return rows.map((r) => this.toEntity(r));
  }

  async findById(id: string): Promise<Holiday | undefined> {
    const row = await this.prisma.holiday.findUnique({
      where: { id },
      include: { setting: true },
    });
    return row ? this.toEntity(row) : undefined;
  }

  async create(holiday: Holiday): Promise<Holiday> {
    const row = await this.prisma.holiday.create({
      data: {
        id: holiday.id,
        date: dateOnlyToDate(holiday.date),
        hebrewDate: holiday.hebrewDate ?? null,
        nameHe: holiday.nameHe,
        nameEn: holiday.nameEn ?? null,
        type: holiday.type,
        source: holiday.source,
        defaultBehavior: holiday.defaultBehavior,
        createdAt: new Date(holiday.createdAt),
      },
      include: { setting: true },
    });
    return this.toEntity(row);
  }

  async upsertSetting(setting: ClinicHolidaySetting): Promise<ClinicHolidaySetting> {
    const row = await this.prisma.clinicHolidaySetting.upsert({
      where: { holidayId: setting.holidayId },
      create: {
        id: setting.id,
        holidayId: setting.holidayId,
        status: setting.status,
        customStartTime: setting.customStartTime ?? null,
        customEndTime: setting.customEndTime ?? null,
      },
      update: {
        status: setting.status,
        customStartTime: setting.customStartTime ?? null,
        customEndTime: setting.customEndTime ?? null,
      },
    });
    return {
      id: row.id,
      holidayId: row.holidayId,
      status: row.status,
      customStartTime: row.customStartTime ?? undefined,
      customEndTime: row.customEndTime ?? undefined,
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  private toEntity(row: HolidayRow): Holiday {
    return {
      id: row.id,
      date: dateToDateOnly(row.date),
      hebrewDate: row.hebrewDate ?? undefined,
      nameHe: row.nameHe,
      nameEn: row.nameEn ?? undefined,
      type: row.type,
      source: row.source,
      defaultBehavior: row.defaultBehavior,
      createdAt: row.createdAt.toISOString(),
      setting: row.setting
        ? {
            id: row.setting.id,
            holidayId: row.setting.holidayId,
            status: row.setting.status,
            customStartTime: row.setting.customStartTime ?? undefined,
            customEndTime: row.setting.customEndTime ?? undefined,
            updatedAt: row.setting.updatedAt.toISOString(),
          }
        : undefined,
    };
  }
}

@Injectable()
export class PrismaClinicSettingsRepository implements ClinicSettingsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async get(): Promise<ClinicSettings> {
    const row = await this.prisma.clinicSettings.upsert({
      where: { id: CLINIC_SETTINGS_ID },
      create: { id: CLINIC_SETTINGS_ID },
      update: {},
    });
    return this.toEntity(row);
  }

  async update(patch: Partial<ClinicSettings>): Promise<ClinicSettings> {
    const data: Prisma.ClinicSettingsUpdateInput = {};
    if (patch.name !== undefined) data.name = patch.name;
    if ('address' in patch) data.address = patch.address ?? null;
    if ('phone' in patch) data.phone = patch.phone ?? null;
    if ('navigationUrl' in patch) data.navigationUrl = patch.navigationUrl ?? null;
    if ('logoUrl' in patch) data.logoUrl = patch.logoUrl ?? null;
    if (patch.timezone !== undefined) data.timezone = patch.timezone;
    if (patch.defaultLanguage !== undefined) data.defaultLanguage = patch.defaultLanguage;
    if ('cancellationPolicy' in patch) data.cancellationPolicy = patch.cancellationPolicy ?? null;
    if (patch.minBookingLeadMinutes !== undefined) {
      data.minBookingLeadMinutes = patch.minBookingLeadMinutes;
    }
    if (patch.maxAdvanceDays !== undefined) data.maxAdvanceDays = patch.maxAdvanceDays;
    if (patch.minCancelHours !== undefined) data.minCancelHours = patch.minCancelHours;
    if (patch.minRescheduleHours !== undefined) data.minRescheduleHours = patch.minRescheduleHours;
    if (patch.slotIntervalMinutes !== undefined) {
      data.slotIntervalMinutes = patch.slotIntervalMinutes;
    }
    await this.get();
    const row = await this.prisma.clinicSettings.update({
      where: { id: CLINIC_SETTINGS_ID },
      data,
    });
    return this.toEntity(row);
  }

  private toEntity(row: {
    id: string;
    name: string;
    address: string | null;
    phone: string | null;
    navigationUrl: string | null;
    logoUrl: string | null;
    timezone: string;
    defaultLanguage: string;
    cancellationPolicy: string | null;
    minBookingLeadMinutes: number;
    maxAdvanceDays: number;
    minCancelHours: number;
    minRescheduleHours: number;
    slotIntervalMinutes: number;
    createdAt: Date;
    updatedAt: Date;
  }): ClinicSettings {
    return {
      id: row.id,
      name: row.name,
      address: row.address ?? undefined,
      phone: row.phone ?? undefined,
      navigationUrl: row.navigationUrl ?? undefined,
      logoUrl: row.logoUrl ?? undefined,
      timezone: row.timezone,
      defaultLanguage: row.defaultLanguage,
      cancellationPolicy: row.cancellationPolicy ?? undefined,
      minBookingLeadMinutes: row.minBookingLeadMinutes,
      maxAdvanceDays: row.maxAdvanceDays,
      minCancelHours: row.minCancelHours,
      minRescheduleHours: row.minRescheduleHours,
      slotIntervalMinutes: row.slotIntervalMinutes,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }
}
