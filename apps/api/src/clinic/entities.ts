/**
 * Domain entities for clinic configuration (spec §7-§9, §17.4). Plain data
 * shapes independent of the ORM. Conventions:
 *  - Instant timestamps (createdAt/updatedAt/startAt/endAt) are ISO-8601 UTC strings.
 *  - Wall-clock times of day (startTime/endTime) are "HH:mm" strings.
 *  - Calendar-only dates (holiday date, effective dates) are "YYYY-MM-DD" strings.
 */

export type BlockedPeriodCategory =
  'vacation' | 'illness' | 'study' | 'personal' | 'holiday' | 'other';

export type HolidayBehavior = 'open_as_usual' | 'closed' | 'special_hours' | 'not_configured';

export interface ClinicLocation {
  id: string;
  name: string;
  address?: string;
  navigationUrl?: string;
  phone?: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Practitioner {
  id: string;
  userId?: string;
  displayName: string;
  timezone: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TreatmentType {
  id: string;
  name: string;
  description?: string;
  durationMinutes: number;
  bufferBeforeMinutes: number;
  bufferAfterMinutes: number;
  price?: number;
  currency?: string;
  active: boolean;
  bookableOnline: boolean;
  requiresManualApproval: boolean;
  newPatientsOnly: boolean;
  returningPatientsOnly: boolean;
  calendarColor?: string;
  maxDailyCapacity?: number;
  locationId?: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}

export interface AvailabilityBreak {
  id: string;
  availabilityRuleId: string;
  startTime: string;
  endTime: string;
}

export interface AvailabilityRule {
  id: string;
  practitionerId: string;
  /** 0 = Sunday .. 6 = Saturday. */
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  locationId?: string;
  maxConcurrent: number;
  effectiveFrom?: string;
  effectiveTo?: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
  breaks: AvailabilityBreak[];
}

export interface AvailabilityException {
  id: string;
  practitionerId: string;
  date: string;
  isOpen: boolean;
  startTime?: string;
  endTime?: string;
  locationId?: string;
  reason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface BlockedPeriod {
  id: string;
  practitionerId: string;
  title: string;
  startAt: string;
  endAt: string;
  category: BlockedPeriodCategory;
  internalReason?: string;
  publicReason?: string;
  recurrenceRule?: string;
  createdById?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ClinicHolidaySetting {
  id: string;
  holidayId: string;
  status: HolidayBehavior;
  customStartTime?: string;
  customEndTime?: string;
  updatedAt: string;
}

export interface Holiday {
  id: string;
  date: string;
  hebrewDate?: string;
  nameHe: string;
  nameEn?: string;
  type: string;
  source: string;
  defaultBehavior: HolidayBehavior;
  createdAt: string;
  setting?: ClinicHolidaySetting;
}

export interface ClinicSettings {
  id: string;
  name: string;
  address?: string;
  phone?: string;
  navigationUrl?: string;
  logoUrl?: string;
  timezone: string;
  defaultLanguage: string;
  cancellationPolicy?: string;
  /** Booking policy (spec §10-§12). */
  minBookingLeadMinutes: number;
  maxAdvanceDays: number;
  minCancelHours: number;
  minRescheduleHours: number;
  slotIntervalMinutes: number;
  createdAt: string;
  updatedAt: string;
}
