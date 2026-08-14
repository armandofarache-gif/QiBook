import type { HolidayBehavior } from '../entities';

export const HOLIDAY_PROVIDER = Symbol('HOLIDAY_PROVIDER');

/** A holiday definition as supplied by a provider (before persistence). */
export interface HolidaySeed {
  date: string;
  hebrewDate?: string;
  nameHe: string;
  nameEn?: string;
  type: string;
  defaultBehavior: HolidayBehavior;
}

/**
 * Source of holiday definitions. Replaceable (spec §9): a future provider can
 * pull from Hebcal or a government feed without changing the rest of the app.
 */
export interface HolidayProvider {
  readonly source: string;
  /** Holidays overlapping the given inclusive year range. */
  getHolidays(fromYear: number, toYear: number): HolidaySeed[];
}
