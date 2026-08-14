import { Inject, Injectable } from '@nestjs/common';
import type { ClinicSettings } from '../entities';
import { CLINIC_SETTINGS_REPOSITORY, type ClinicSettingsRepository } from '../repositories';

export interface UpdateClinicSettingsInput {
  name?: string;
  address?: string;
  phone?: string;
  navigationUrl?: string;
  logoUrl?: string;
  timezone?: string;
  defaultLanguage?: string;
  cancellationPolicy?: string;
}

/** Singleton clinic profile/settings (spec §17.4). */
@Injectable()
export class ClinicSettingsService {
  constructor(
    @Inject(CLINIC_SETTINGS_REPOSITORY)
    private readonly repository: ClinicSettingsRepository,
  ) {}

  async get(): Promise<ClinicSettings> {
    return this.repository.get();
  }

  async update(input: UpdateClinicSettingsInput): Promise<ClinicSettings> {
    return this.repository.update(input);
  }
}
