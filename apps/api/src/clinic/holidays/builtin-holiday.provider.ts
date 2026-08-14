import { Injectable } from '@nestjs/common';
import type { HolidayProvider, HolidaySeed } from './holiday-provider';

/**
 * Built-in, offline holiday source (spec §9). Ships a small static set of major
 * Israeli/Jewish holidays so the clinic works without an external feed. Intended
 * to be replaced by a live provider (e.g. Hebcal) in a later phase.
 */
@Injectable()
export class BuiltinHolidayProvider implements HolidayProvider {
  readonly source = 'builtin';

  private readonly seeds: HolidaySeed[] = [
    {
      date: '2026-04-01',
      nameHe: 'ערב פסח',
      nameEn: 'Passover Eve',
      type: 'jewish',
      defaultBehavior: 'special_hours',
    },
    {
      date: '2026-04-02',
      nameHe: 'פסח',
      nameEn: 'Passover',
      type: 'jewish',
      defaultBehavior: 'closed',
    },
    {
      date: '2026-04-08',
      nameHe: 'שביעי של פסח',
      nameEn: 'Seventh day of Passover',
      type: 'jewish',
      defaultBehavior: 'closed',
    },
    {
      date: '2026-04-22',
      nameHe: 'יום העצמאות',
      nameEn: 'Independence Day',
      type: 'national',
      defaultBehavior: 'closed',
    },
    {
      date: '2026-05-22',
      nameHe: 'שבועות',
      nameEn: 'Shavuot',
      type: 'jewish',
      defaultBehavior: 'closed',
    },
    {
      date: '2026-09-12',
      nameHe: 'ראש השנה',
      nameEn: 'Rosh Hashanah',
      type: 'jewish',
      defaultBehavior: 'closed',
    },
    {
      date: '2026-09-21',
      nameHe: 'יום כיפור',
      nameEn: 'Yom Kippur',
      type: 'jewish',
      defaultBehavior: 'closed',
    },
    {
      date: '2026-09-26',
      nameHe: 'סוכות',
      nameEn: 'Sukkot',
      type: 'jewish',
      defaultBehavior: 'closed',
    },
  ];

  getHolidays(fromYear: number, toYear: number): HolidaySeed[] {
    return this.seeds.filter((s) => {
      const year = Number(s.date.slice(0, 4));
      return year >= fromYear && year <= toYear;
    });
  }
}
