import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { AuditAction, AuditLogService } from '../auth/audit/audit-log.service';
import {
  PRACTITIONER_REPOSITORY,
  TREATMENT_TYPE_REPOSITORY,
  type PractitionerRepository,
  type TreatmentTypeRepository,
} from '../clinic/repositories';
import type { TimeRange, WaitingListEntry } from './entities';
import { timeToMinutes } from '../appointments/timezone';
import { WAITING_LIST_ENTRY_REPOSITORY, type WaitingListEntryRepository } from './repositories';

export interface JoinWaitingListInput {
  treatmentTypeId: string;
  practitionerId?: string;
  dateFrom: string;
  dateTo: string;
  daysOfWeek?: number[];
  timeRanges?: TimeRange[];
}

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Patient-facing waiting-list membership (spec §13): join, list, leave. */
@Injectable()
export class WaitingListService {
  constructor(
    @Inject(WAITING_LIST_ENTRY_REPOSITORY)
    private readonly entries: WaitingListEntryRepository,
    @Inject(TREATMENT_TYPE_REPOSITORY)
    private readonly treatmentTypes: TreatmentTypeRepository,
    @Inject(PRACTITIONER_REPOSITORY)
    private readonly practitioners: PractitionerRepository,
    private readonly audit: AuditLogService,
  ) {}

  async join(patientId: string, input: JoinWaitingListInput): Promise<WaitingListEntry> {
    const treatment = await this.treatmentTypes.findById(input.treatmentTypeId);
    if (!treatment || !treatment.active || treatment.deletedAt) {
      throw new NotFoundException('Treatment type not found');
    }
    if (input.practitionerId) {
      const practitioner = await this.practitioners.findById(input.practitionerId);
      if (!practitioner || !practitioner.active) {
        throw new NotFoundException('Practitioner not found');
      }
    }
    this.assertDateRange(input.dateFrom, input.dateTo);
    const daysOfWeek = this.normalizeDays(input.daysOfWeek ?? []);
    const timeRanges = this.normalizeRanges(input.timeRanges ?? []);

    const now = new Date().toISOString();
    const entry: WaitingListEntry = {
      id: randomUUID(),
      patientId,
      treatmentTypeId: input.treatmentTypeId,
      practitionerId: input.practitionerId,
      dateFrom: input.dateFrom,
      dateTo: input.dateTo,
      daysOfWeek,
      timeRanges,
      status: 'active',
      createdAt: now,
      updatedAt: now,
    };
    const created = await this.entries.create(entry);
    this.audit.record({
      action: AuditAction.WaitingListJoined,
      actorId: patientId,
      entityType: 'waiting_list_entry',
      entityId: created.id,
    });
    return created;
  }

  async listMine(patientId: string): Promise<WaitingListEntry[]> {
    return this.entries.list({ patientId });
  }

  async leave(patientId: string, id: string): Promise<WaitingListEntry> {
    const entry = await this.requireOwned(patientId, id);
    if (entry.status !== 'active') {
      throw new ConflictException('Waiting-list entry is not active');
    }
    const now = new Date().toISOString();
    const updated = await this.entries.update(id, { status: 'cancelled', cancelledAt: now });
    this.audit.record({
      action: AuditAction.WaitingListLeft,
      actorId: patientId,
      entityType: 'waiting_list_entry',
      entityId: id,
    });
    return updated;
  }

  async adminList(filter?: { treatmentTypeId?: string }): Promise<WaitingListEntry[]> {
    return this.entries.list({
      treatmentTypeId: filter?.treatmentTypeId,
      statuses: ['active'],
    });
  }

  private async requireOwned(patientId: string, id: string): Promise<WaitingListEntry> {
    const entry = await this.entries.findById(id);
    if (!entry) throw new NotFoundException('Waiting-list entry not found');
    if (entry.patientId !== patientId) {
      throw new ForbiddenException('Not your waiting-list entry');
    }
    return entry;
  }

  private assertDateRange(from: string, to: string): void {
    if (to < from) {
      throw new BadRequestException('dateTo must be on or after dateFrom');
    }
  }

  private normalizeDays(days: number[]): number[] {
    for (const day of days) {
      if (!Number.isInteger(day) || day < 0 || day > 6) {
        throw new BadRequestException('daysOfWeek must be integers 0-6');
      }
    }
    return [...new Set(days)].sort((a, b) => a - b);
  }

  private normalizeRanges(ranges: TimeRange[]): TimeRange[] {
    for (const range of ranges) {
      if (!TIME_PATTERN.test(range.start) || !TIME_PATTERN.test(range.end)) {
        throw new BadRequestException('timeRanges must use HH:mm');
      }
      if (timeToMinutes(range.end) <= timeToMinutes(range.start)) {
        throw new BadRequestException('timeRange end must be after start');
      }
    }
    return ranges;
  }
}
