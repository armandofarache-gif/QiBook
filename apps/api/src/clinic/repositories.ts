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
} from './entities';

/**
 * Repository ports (interfaces) + DI tokens for clinic configuration.
 * In-memory adapters back tests; Prisma adapters back runtime. Bound centrally
 * by PersistenceModule based on PERSISTENCE_DRIVER.
 */

export const TREATMENT_TYPE_REPOSITORY = Symbol('TREATMENT_TYPE_REPOSITORY');
export const CLINIC_LOCATION_REPOSITORY = Symbol('CLINIC_LOCATION_REPOSITORY');
export const PRACTITIONER_REPOSITORY = Symbol('PRACTITIONER_REPOSITORY');
export const AVAILABILITY_RULE_REPOSITORY = Symbol('AVAILABILITY_RULE_REPOSITORY');
export const AVAILABILITY_EXCEPTION_REPOSITORY = Symbol('AVAILABILITY_EXCEPTION_REPOSITORY');
export const BLOCKED_PERIOD_REPOSITORY = Symbol('BLOCKED_PERIOD_REPOSITORY');
export const HOLIDAY_REPOSITORY = Symbol('HOLIDAY_REPOSITORY');
export const CLINIC_SETTINGS_REPOSITORY = Symbol('CLINIC_SETTINGS_REPOSITORY');

export interface TreatmentTypeRepository {
  list(options?: { includeDeleted?: boolean }): Promise<TreatmentType[]>;
  findById(id: string): Promise<TreatmentType | undefined>;
  create(treatmentType: TreatmentType): Promise<TreatmentType>;
  update(id: string, patch: Partial<TreatmentType>): Promise<TreatmentType>;
}

export interface ClinicLocationRepository {
  list(options?: { includeInactive?: boolean }): Promise<ClinicLocation[]>;
  findById(id: string): Promise<ClinicLocation | undefined>;
  create(location: ClinicLocation): Promise<ClinicLocation>;
  update(id: string, patch: Partial<ClinicLocation>): Promise<ClinicLocation>;
}

export interface PractitionerRepository {
  list(options?: { includeInactive?: boolean }): Promise<Practitioner[]>;
  findById(id: string): Promise<Practitioner | undefined>;
  create(practitioner: Practitioner): Promise<Practitioner>;
  update(id: string, patch: Partial<Practitioner>): Promise<Practitioner>;
}

export interface AvailabilityRuleRepository {
  listByPractitioner(practitionerId: string): Promise<AvailabilityRule[]>;
  findById(id: string): Promise<AvailabilityRule | undefined>;
  create(rule: AvailabilityRule): Promise<AvailabilityRule>;
  update(id: string, patch: Partial<AvailabilityRule>): Promise<AvailabilityRule>;
  remove(id: string): Promise<void>;
}

export interface AvailabilityExceptionRepository {
  listByPractitioner(practitionerId: string): Promise<AvailabilityException[]>;
  findById(id: string): Promise<AvailabilityException | undefined>;
  upsert(exception: AvailabilityException): Promise<AvailabilityException>;
  remove(id: string): Promise<void>;
}

export interface BlockedPeriodRepository {
  listByPractitioner(practitionerId: string): Promise<BlockedPeriod[]>;
  findById(id: string): Promise<BlockedPeriod | undefined>;
  create(period: BlockedPeriod): Promise<BlockedPeriod>;
  update(id: string, patch: Partial<BlockedPeriod>): Promise<BlockedPeriod>;
  remove(id: string): Promise<void>;
}

export interface HolidayRepository {
  list(options?: { from?: string; to?: string }): Promise<Holiday[]>;
  findById(id: string): Promise<Holiday | undefined>;
  create(holiday: Holiday): Promise<Holiday>;
  upsertSetting(setting: ClinicHolidaySetting): Promise<ClinicHolidaySetting>;
}

export interface ClinicSettingsRepository {
  get(): Promise<ClinicSettings>;
  update(patch: Partial<ClinicSettings>): Promise<ClinicSettings>;
}
