import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { ClinicLocation } from '../entities';
import { CLINIC_LOCATION_REPOSITORY, type ClinicLocationRepository } from '../repositories';

export interface CreateLocationInput {
  name: string;
  address?: string;
  navigationUrl?: string;
  phone?: string;
  active?: boolean;
}

export type UpdateLocationInput = Partial<CreateLocationInput>;

/** Clinic location/branch management (spec §17.4). */
@Injectable()
export class LocationService {
  constructor(
    @Inject(CLINIC_LOCATION_REPOSITORY)
    private readonly repository: ClinicLocationRepository,
  ) {}

  async listPublic(): Promise<ClinicLocation[]> {
    return this.repository.list();
  }

  async listAll(): Promise<ClinicLocation[]> {
    return this.repository.list({ includeInactive: true });
  }

  async getById(id: string): Promise<ClinicLocation> {
    const location = await this.repository.findById(id);
    if (!location) throw new NotFoundException('Location not found');
    return location;
  }

  async create(input: CreateLocationInput): Promise<ClinicLocation> {
    const now = new Date().toISOString();
    return this.repository.create({
      id: randomUUID(),
      name: input.name,
      address: input.address,
      navigationUrl: input.navigationUrl,
      phone: input.phone,
      active: input.active ?? true,
      createdAt: now,
      updatedAt: now,
    });
  }

  async update(id: string, input: UpdateLocationInput): Promise<ClinicLocation> {
    await this.getById(id);
    return this.repository.update(id, { ...input, updatedAt: new Date().toISOString() });
  }
}
