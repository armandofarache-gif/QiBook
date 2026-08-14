import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { BlockedPeriod, BlockedPeriodCategory } from '../entities';
import {
  BLOCKED_PERIOD_REPOSITORY,
  PRACTITIONER_REPOSITORY,
  type BlockedPeriodRepository,
  type PractitionerRepository,
} from '../repositories';

export interface CreateBlockedPeriodInput {
  title: string;
  startAt: string;
  endAt: string;
  category?: BlockedPeriodCategory;
  internalReason?: string;
  publicReason?: string;
  recurrenceRule?: string;
}

export type UpdateBlockedPeriodInput = Partial<CreateBlockedPeriodInput>;

/** Vacations, sick days and other time blocks (spec §8.2). */
@Injectable()
export class BlockedPeriodService {
  constructor(
    @Inject(BLOCKED_PERIOD_REPOSITORY)
    private readonly repository: BlockedPeriodRepository,
    @Inject(PRACTITIONER_REPOSITORY)
    private readonly practitioners: PractitionerRepository,
  ) {}

  async list(practitionerId: string): Promise<BlockedPeriod[]> {
    await this.ensurePractitioner(practitionerId);
    return this.repository.listByPractitioner(practitionerId);
  }

  async create(
    practitionerId: string,
    input: CreateBlockedPeriodInput,
    createdById?: string,
  ): Promise<BlockedPeriod> {
    await this.ensurePractitioner(practitionerId);
    this.assertRange(input.startAt, input.endAt);
    const now = new Date().toISOString();
    return this.repository.create({
      id: randomUUID(),
      practitionerId,
      title: input.title,
      startAt: input.startAt,
      endAt: input.endAt,
      category: input.category ?? 'other',
      internalReason: input.internalReason,
      publicReason: input.publicReason,
      recurrenceRule: input.recurrenceRule,
      createdById,
      createdAt: now,
      updatedAt: now,
    });
  }

  async update(id: string, input: UpdateBlockedPeriodInput): Promise<BlockedPeriod> {
    const existing = await this.repository.findById(id);
    if (!existing) throw new NotFoundException('Blocked period not found');
    const startAt = input.startAt ?? existing.startAt;
    const endAt = input.endAt ?? existing.endAt;
    this.assertRange(startAt, endAt);
    return this.repository.update(id, { ...input, updatedAt: new Date().toISOString() });
  }

  async remove(id: string): Promise<void> {
    const existing = await this.repository.findById(id);
    if (!existing) throw new NotFoundException('Blocked period not found');
    await this.repository.remove(id);
  }

  private assertRange(startAt: string, endAt: string): void {
    if (new Date(startAt).getTime() >= new Date(endAt).getTime()) {
      throw new BadRequestException('startAt must be before endAt');
    }
  }

  private async ensurePractitioner(practitionerId: string): Promise<void> {
    const practitioner = await this.practitioners.findById(practitionerId);
    if (!practitioner) throw new NotFoundException('Practitioner not found');
  }
}
