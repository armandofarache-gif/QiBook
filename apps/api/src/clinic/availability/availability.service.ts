import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { AvailabilityBreak, AvailabilityException, AvailabilityRule } from '../entities';
import {
  AVAILABILITY_EXCEPTION_REPOSITORY,
  AVAILABILITY_RULE_REPOSITORY,
  PRACTITIONER_REPOSITORY,
  type AvailabilityExceptionRepository,
  type AvailabilityRuleRepository,
  type PractitionerRepository,
} from '../repositories';

export interface BreakInput {
  startTime: string;
  endTime: string;
}

export interface CreateAvailabilityRuleInput {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  locationId?: string;
  maxConcurrent?: number;
  effectiveFrom?: string;
  effectiveTo?: string;
  active?: boolean;
  breaks?: BreakInput[];
}

export type UpdateAvailabilityRuleInput = Partial<CreateAvailabilityRuleInput>;

export interface UpsertExceptionInput {
  date: string;
  isOpen: boolean;
  startTime?: string;
  endTime?: string;
  locationId?: string;
  reason?: string;
}

/** Weekly working hours, breaks and per-day exceptions (spec §8.1-§8.3). */
@Injectable()
export class AvailabilityService {
  constructor(
    @Inject(AVAILABILITY_RULE_REPOSITORY)
    private readonly rules: AvailabilityRuleRepository,
    @Inject(AVAILABILITY_EXCEPTION_REPOSITORY)
    private readonly exceptions: AvailabilityExceptionRepository,
    @Inject(PRACTITIONER_REPOSITORY)
    private readonly practitioners: PractitionerRepository,
  ) {}

  async listRules(practitionerId: string): Promise<AvailabilityRule[]> {
    await this.ensurePractitioner(practitionerId);
    return this.rules.listByPractitioner(practitionerId);
  }

  async createRule(
    practitionerId: string,
    input: CreateAvailabilityRuleInput,
  ): Promise<AvailabilityRule> {
    await this.ensurePractitioner(practitionerId);
    this.assertWindow(input.startTime, input.endTime);
    const breaks = this.buildBreaks(input.startTime, input.endTime, input.breaks);
    const now = new Date().toISOString();
    return this.rules.create({
      id: randomUUID(),
      practitionerId,
      dayOfWeek: input.dayOfWeek,
      startTime: input.startTime,
      endTime: input.endTime,
      locationId: input.locationId,
      maxConcurrent: input.maxConcurrent ?? 1,
      effectiveFrom: input.effectiveFrom,
      effectiveTo: input.effectiveTo,
      active: input.active ?? true,
      createdAt: now,
      updatedAt: now,
      breaks,
    });
  }

  async updateRule(id: string, input: UpdateAvailabilityRuleInput): Promise<AvailabilityRule> {
    const existing = await this.rules.findById(id);
    if (!existing) throw new NotFoundException('Availability rule not found');
    const startTime = input.startTime ?? existing.startTime;
    const endTime = input.endTime ?? existing.endTime;
    this.assertWindow(startTime, endTime);
    const { breaks, ...rest } = input;
    const patch: Partial<AvailabilityRule> = {
      ...rest,
      updatedAt: new Date().toISOString(),
    };
    if (breaks) {
      patch.breaks = this.buildBreaks(startTime, endTime, breaks);
    }
    return this.rules.update(id, patch);
  }

  async removeRule(id: string): Promise<void> {
    const existing = await this.rules.findById(id);
    if (!existing) throw new NotFoundException('Availability rule not found');
    await this.rules.remove(id);
  }

  async listExceptions(practitionerId: string): Promise<AvailabilityException[]> {
    await this.ensurePractitioner(practitionerId);
    return this.exceptions.listByPractitioner(practitionerId);
  }

  async upsertException(
    practitionerId: string,
    input: UpsertExceptionInput,
  ): Promise<AvailabilityException> {
    await this.ensurePractitioner(practitionerId);
    if (input.isOpen) {
      if (!input.startTime || !input.endTime) {
        throw new BadRequestException('Open exceptions require startTime and endTime');
      }
      this.assertWindow(input.startTime, input.endTime);
    }
    const now = new Date().toISOString();
    return this.exceptions.upsert({
      id: randomUUID(),
      practitionerId,
      date: input.date,
      isOpen: input.isOpen,
      startTime: input.isOpen ? input.startTime : undefined,
      endTime: input.isOpen ? input.endTime : undefined,
      locationId: input.locationId,
      reason: input.reason,
      createdAt: now,
      updatedAt: now,
    });
  }

  async removeException(id: string): Promise<void> {
    const existing = await this.exceptions.findById(id);
    if (!existing) throw new NotFoundException('Availability exception not found');
    await this.exceptions.remove(id);
  }

  private buildBreaks(
    ruleStart: string,
    ruleEnd: string,
    breaks?: BreakInput[],
  ): AvailabilityBreak[] {
    if (!breaks?.length) return [];
    return breaks.map((b) => {
      this.assertWindow(b.startTime, b.endTime);
      if (b.startTime < ruleStart || b.endTime > ruleEnd) {
        throw new BadRequestException('Break must fall within the working window');
      }
      return {
        id: randomUUID(),
        availabilityRuleId: '',
        startTime: b.startTime,
        endTime: b.endTime,
      };
    });
  }

  private assertWindow(startTime: string, endTime: string): void {
    if (startTime >= endTime) {
      throw new BadRequestException('startTime must be before endTime');
    }
  }

  private async ensurePractitioner(practitionerId: string): Promise<void> {
    const practitioner = await this.practitioners.findById(practitionerId);
    if (!practitioner) throw new NotFoundException('Practitioner not found');
  }
}
