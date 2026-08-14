import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { TreatmentType } from '../entities';
import { TREATMENT_TYPE_REPOSITORY, type TreatmentTypeRepository } from '../repositories';

export interface CreateTreatmentTypeInput {
  name: string;
  description?: string;
  durationMinutes: number;
  bufferBeforeMinutes?: number;
  bufferAfterMinutes?: number;
  price?: number;
  currency?: string;
  active?: boolean;
  bookableOnline?: boolean;
  requiresManualApproval?: boolean;
  newPatientsOnly?: boolean;
  returningPatientsOnly?: boolean;
  calendarColor?: string;
  maxDailyCapacity?: number;
  locationId?: string;
}

export type UpdateTreatmentTypeInput = Partial<CreateTreatmentTypeInput>;

/** Treatment/service catalogue management (spec §7, §26.3). */
@Injectable()
export class TreatmentTypeService {
  constructor(
    @Inject(TREATMENT_TYPE_REPOSITORY)
    private readonly repository: TreatmentTypeRepository,
  ) {}

  /** Public catalogue: only active, online-bookable, non-deleted treatments. */
  async listPublic(): Promise<TreatmentType[]> {
    const all = await this.repository.list();
    return all.filter((t) => t.active && t.bookableOnline);
  }

  /** Admin view: includes inactive treatments (soft-deleted excluded by default). */
  async listAll(includeDeleted = false): Promise<TreatmentType[]> {
    return this.repository.list({ includeDeleted });
  }

  async getById(id: string): Promise<TreatmentType> {
    const treatment = await this.repository.findById(id);
    if (!treatment || treatment.deletedAt) {
      throw new NotFoundException('Treatment type not found');
    }
    return treatment;
  }

  async create(input: CreateTreatmentTypeInput): Promise<TreatmentType> {
    const now = new Date().toISOString();
    const treatment: TreatmentType = {
      id: randomUUID(),
      name: input.name,
      description: input.description,
      durationMinutes: input.durationMinutes,
      bufferBeforeMinutes: input.bufferBeforeMinutes ?? 0,
      bufferAfterMinutes: input.bufferAfterMinutes ?? 0,
      price: input.price,
      currency: input.currency,
      active: input.active ?? true,
      bookableOnline: input.bookableOnline ?? true,
      requiresManualApproval: input.requiresManualApproval ?? false,
      newPatientsOnly: input.newPatientsOnly ?? false,
      returningPatientsOnly: input.returningPatientsOnly ?? false,
      calendarColor: input.calendarColor,
      maxDailyCapacity: input.maxDailyCapacity,
      locationId: input.locationId,
      createdAt: now,
      updatedAt: now,
    };
    return this.repository.create(treatment);
  }

  async update(id: string, input: UpdateTreatmentTypeInput): Promise<TreatmentType> {
    await this.getById(id);
    return this.repository.update(id, { ...input, updatedAt: new Date().toISOString() });
  }

  /** Soft delete (spec §7): keeps history, hides from catalogue. */
  async remove(id: string): Promise<void> {
    await this.getById(id);
    const now = new Date().toISOString();
    await this.repository.update(id, { active: false, deletedAt: now, updatedAt: now });
  }
}
