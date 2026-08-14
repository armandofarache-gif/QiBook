import { Inject, Injectable, NotFoundException, OnModuleInit } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Holiday, HolidayBehavior } from '../entities';
import { HOLIDAY_REPOSITORY, type HolidayRepository } from '../repositories';
import { HOLIDAY_PROVIDER, type HolidayProvider } from './holiday-provider';

export interface ResolvedHoliday extends Holiday {
  /** Effective behavior once clinic settings are applied over the default. */
  effectiveBehavior: HolidayBehavior;
}

export interface SetHolidayBehaviorInput {
  status: HolidayBehavior;
  customStartTime?: string;
  customEndTime?: string;
}

/** Holiday calendar and per-holiday clinic behavior (spec §9). */
@Injectable()
export class HolidayService implements OnModuleInit {
  constructor(
    @Inject(HOLIDAY_REPOSITORY)
    private readonly repository: HolidayRepository,
    @Inject(HOLIDAY_PROVIDER)
    private readonly provider: HolidayProvider,
  ) {}

  /** Seed the built-in holiday set on startup if none are present yet. */
  async onModuleInit(): Promise<void> {
    const existing = await this.repository.list();
    if (existing.length > 0) return;
    const year = new Date().getFullYear();
    const seeds = this.provider.getHolidays(year, year + 1);
    for (const seed of seeds) {
      await this.repository.create({
        id: randomUUID(),
        date: seed.date,
        hebrewDate: seed.hebrewDate,
        nameHe: seed.nameHe,
        nameEn: seed.nameEn,
        type: seed.type,
        source: this.provider.source,
        defaultBehavior: seed.defaultBehavior,
        createdAt: new Date().toISOString(),
      });
    }
  }

  async list(from?: string, to?: string): Promise<ResolvedHoliday[]> {
    const holidays = await this.repository.list({ from, to });
    return holidays.map((h) => this.resolve(h));
  }

  async setBehavior(holidayId: string, input: SetHolidayBehaviorInput): Promise<ResolvedHoliday> {
    const holiday = await this.repository.findById(holidayId);
    if (!holiday) throw new NotFoundException('Holiday not found');
    await this.repository.upsertSetting({
      id: randomUUID(),
      holidayId,
      status: input.status,
      customStartTime: input.status === 'special_hours' ? input.customStartTime : undefined,
      customEndTime: input.status === 'special_hours' ? input.customEndTime : undefined,
      updatedAt: new Date().toISOString(),
    });
    const updated = await this.repository.findById(holidayId);
    return this.resolve(updated ?? holiday);
  }

  private resolve(holiday: Holiday): ResolvedHoliday {
    const status = holiday.setting?.status;
    const effectiveBehavior =
      status && status !== 'not_configured' ? status : holiday.defaultBehavior;
    return { ...holiday, effectiveBehavior };
  }
}
