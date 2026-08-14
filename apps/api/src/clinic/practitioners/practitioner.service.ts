import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Practitioner } from '../entities';
import { PRACTITIONER_REPOSITORY, type PractitionerRepository } from '../repositories';

export interface CreatePractitionerInput {
  displayName: string;
  userId?: string;
  timezone?: string;
  active?: boolean;
}

export type UpdatePractitionerInput = Partial<Omit<CreatePractitionerInput, 'userId'>>;

/** Practitioner (treating clinician) management (spec §8). */
@Injectable()
export class PractitionerService {
  constructor(
    @Inject(PRACTITIONER_REPOSITORY)
    private readonly repository: PractitionerRepository,
  ) {}

  async listPublic(): Promise<Practitioner[]> {
    return this.repository.list();
  }

  async listAll(): Promise<Practitioner[]> {
    return this.repository.list({ includeInactive: true });
  }

  async getById(id: string): Promise<Practitioner> {
    const practitioner = await this.repository.findById(id);
    if (!practitioner) throw new NotFoundException('Practitioner not found');
    return practitioner;
  }

  async create(input: CreatePractitionerInput): Promise<Practitioner> {
    const now = new Date().toISOString();
    return this.repository.create({
      id: randomUUID(),
      userId: input.userId,
      displayName: input.displayName,
      timezone: input.timezone ?? 'Asia/Jerusalem',
      active: input.active ?? true,
      createdAt: now,
      updatedAt: now,
    });
  }

  async update(id: string, input: UpdatePractitionerInput): Promise<Practitioner> {
    await this.getById(id);
    return this.repository.update(id, { ...input, updatedAt: new Date().toISOString() });
  }
}
