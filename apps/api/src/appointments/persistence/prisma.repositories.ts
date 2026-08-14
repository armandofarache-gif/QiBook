import { Injectable } from '@nestjs/common';
import { $Enums, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { isoOrUndef } from '../../prisma/time';
import {
  ACTIVE_APPOINTMENT_STATUSES,
  type Appointment,
  type AppointmentHistoryEntry,
  type IdempotencyRecord,
} from '../entities';
import {
  AppointmentOverlapError,
  type AppointmentHistoryRepository,
  type AppointmentQuery,
  type AppointmentRepository,
  type IdempotencyKeyRepository,
} from '../repositories';

type AppointmentRow = Prisma.AppointmentGetPayload<Record<string, never>>;
type HistoryRow = Prisma.AppointmentHistoryGetPayload<Record<string, never>>;
type IdempotencyRow = Prisma.IdempotencyKeyGetPayload<Record<string, never>>;

/** True when a thrown error is a Postgres overlap/unique violation. */
function isOverlapViolation(error: unknown): boolean {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    // P2002: unique constraint. Exclusion constraints surface as raw DB errors.
    if (error.code === 'P2002') return true;
  }
  const message = error instanceof Error ? error.message : String(error);
  return message.includes('appointments_no_overlap') || message.includes('23P01');
}

@Injectable()
export class PrismaAppointmentRepository implements AppointmentRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findById(id: string): Promise<Appointment | undefined> {
    const row = await this.prisma.appointment.findUnique({ where: { id } });
    return row ? this.toEntity(row) : undefined;
  }

  async list(query?: AppointmentQuery): Promise<Appointment[]> {
    const where: Prisma.AppointmentWhereInput = {};
    if (query?.patientId) where.patientId = query.patientId;
    if (query?.practitionerId) where.practitionerId = query.practitionerId;
    if (query?.statuses) {
      where.status = { in: query.statuses.map((s) => s as $Enums.AppointmentStatus) };
    }
    if (query?.from || query?.to) {
      where.startAt = {};
      if (query.from) where.startAt.gte = new Date(query.from);
      if (query.to) where.startAt.lt = new Date(query.to);
    }
    const rows = await this.prisma.appointment.findMany({ where, orderBy: { startAt: 'asc' } });
    return rows.map((r) => this.toEntity(r));
  }

  async book(appointment: Appointment, options: { maxConcurrent: number }): Promise<Appointment> {
    try {
      const row = await this.prisma.$transaction(async (tx) => {
        const concurrent = await tx.appointment.count({
          where: this.overlapWhere({
            practitionerId: appointment.practitionerId,
            blockStartAt: appointment.blockStartAt,
            blockEndAt: appointment.blockEndAt,
          }),
        });
        if (concurrent >= options.maxConcurrent) {
          throw new AppointmentOverlapError();
        }
        return tx.appointment.create({ data: this.toCreate(appointment) });
      });
      return this.toEntity(row);
    } catch (error) {
      if (error instanceof AppointmentOverlapError) throw error;
      if (isOverlapViolation(error)) throw new AppointmentOverlapError();
      throw error;
    }
  }

  async update(id: string, patch: Partial<Appointment>): Promise<Appointment> {
    const data: Prisma.AppointmentUpdateInput = {};
    if (patch.status !== undefined) data.status = patch.status as $Enums.AppointmentStatus;
    if (patch.startAt !== undefined) data.startAt = new Date(patch.startAt);
    if (patch.endAt !== undefined) data.endAt = new Date(patch.endAt);
    if (patch.blockStartAt !== undefined) data.blockStartAt = new Date(patch.blockStartAt);
    if (patch.blockEndAt !== undefined) data.blockEndAt = new Date(patch.blockEndAt);
    if (patch.operationalNote !== undefined) data.operationalNote = patch.operationalNote ?? null;
    if (patch.cancellationReasonCode !== undefined) {
      data.cancellationReasonCode = patch.cancellationReasonCode ?? null;
    }
    if (patch.cancellationReason !== undefined) {
      data.cancellationReason = patch.cancellationReason ?? null;
    }
    if (patch.attendanceConfirmedAt !== undefined) {
      data.attendanceConfirmedAt = patch.attendanceConfirmedAt
        ? new Date(patch.attendanceConfirmedAt)
        : null;
    }
    if (patch.previousStartAt !== undefined) {
      data.previousStartAt = patch.previousStartAt ? new Date(patch.previousStartAt) : null;
    }
    if (patch.previousEndAt !== undefined) {
      data.previousEndAt = patch.previousEndAt ? new Date(patch.previousEndAt) : null;
    }
    if (patch.cancelledAt !== undefined) {
      data.cancelledAt = patch.cancelledAt ? new Date(patch.cancelledAt) : null;
    }
    try {
      const row = await this.prisma.appointment.update({ where: { id }, data });
      return this.toEntity(row);
    } catch (error) {
      if (isOverlapViolation(error)) throw new AppointmentOverlapError();
      throw error;
    }
  }

  async findActiveOverlapping(args: {
    practitionerId: string;
    blockStartAt: string;
    blockEndAt: string;
    excludeId?: string;
  }): Promise<Appointment[]> {
    const rows = await this.prisma.appointment.findMany({ where: this.overlapWhere(args) });
    return rows.map((r) => this.toEntity(r));
  }

  private overlapWhere(args: {
    practitionerId: string;
    blockStartAt: string;
    blockEndAt: string;
    excludeId?: string;
  }): Prisma.AppointmentWhereInput {
    return {
      practitionerId: args.practitionerId,
      id: args.excludeId ? { not: args.excludeId } : undefined,
      status: { in: ACTIVE_APPOINTMENT_STATUSES.map((s) => s as $Enums.AppointmentStatus) },
      blockStartAt: { lt: new Date(args.blockEndAt) },
      blockEndAt: { gt: new Date(args.blockStartAt) },
    };
  }

  private toCreate(a: Appointment): Prisma.AppointmentCreateInput {
    return {
      id: a.id,
      patientId: a.patientId,
      practitionerId: a.practitionerId,
      treatmentTypeId: a.treatmentTypeId,
      locationId: a.locationId ?? null,
      startAt: new Date(a.startAt),
      endAt: new Date(a.endAt),
      blockStartAt: new Date(a.blockStartAt),
      blockEndAt: new Date(a.blockEndAt),
      timezone: a.timezone,
      status: a.status as $Enums.AppointmentStatus,
      source: a.source as $Enums.AppointmentSource,
      createdById: a.createdById ?? null,
      operationalNote: a.operationalNote ?? null,
      cancellationReasonCode: a.cancellationReasonCode ?? null,
      cancellationReason: a.cancellationReason ?? null,
      externalCalendarEventId: a.externalCalendarEventId ?? null,
      attendanceConfirmedAt: a.attendanceConfirmedAt ? new Date(a.attendanceConfirmedAt) : null,
      previousStartAt: a.previousStartAt ? new Date(a.previousStartAt) : null,
      previousEndAt: a.previousEndAt ? new Date(a.previousEndAt) : null,
      cancelledAt: a.cancelledAt ? new Date(a.cancelledAt) : null,
    };
  }

  private toEntity(row: AppointmentRow): Appointment {
    return {
      id: row.id,
      patientId: row.patientId,
      practitionerId: row.practitionerId,
      treatmentTypeId: row.treatmentTypeId,
      locationId: row.locationId ?? undefined,
      startAt: row.startAt.toISOString(),
      endAt: row.endAt.toISOString(),
      blockStartAt: row.blockStartAt.toISOString(),
      blockEndAt: row.blockEndAt.toISOString(),
      timezone: row.timezone,
      status: row.status,
      source: row.source,
      createdById: row.createdById ?? undefined,
      operationalNote: row.operationalNote ?? undefined,
      cancellationReasonCode: row.cancellationReasonCode ?? undefined,
      cancellationReason: row.cancellationReason ?? undefined,
      externalCalendarEventId: row.externalCalendarEventId ?? undefined,
      attendanceConfirmedAt: isoOrUndef(row.attendanceConfirmedAt),
      previousStartAt: isoOrUndef(row.previousStartAt),
      previousEndAt: isoOrUndef(row.previousEndAt),
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
      cancelledAt: isoOrUndef(row.cancelledAt),
    };
  }
}

@Injectable()
export class PrismaAppointmentHistoryRepository implements AppointmentHistoryRepository {
  constructor(private readonly prisma: PrismaService) {}

  async append(entry: AppointmentHistoryEntry): Promise<AppointmentHistoryEntry> {
    const row = await this.prisma.appointmentHistory.create({
      data: {
        id: entry.id,
        appointmentId: entry.appointmentId,
        action: entry.action,
        oldValues: (entry.oldValues ?? Prisma.JsonNull) as Prisma.InputJsonValue,
        newValues: (entry.newValues ?? Prisma.JsonNull) as Prisma.InputJsonValue,
        performedById: entry.performedById ?? null,
      },
    });
    return this.toEntity(row);
  }

  async listByAppointment(appointmentId: string): Promise<AppointmentHistoryEntry[]> {
    const rows = await this.prisma.appointmentHistory.findMany({
      where: { appointmentId },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map((r) => this.toEntity(r));
  }

  private toEntity(row: HistoryRow): AppointmentHistoryEntry {
    return {
      id: row.id,
      appointmentId: row.appointmentId,
      action: row.action,
      oldValues: (row.oldValues as Record<string, unknown> | null) ?? undefined,
      newValues: (row.newValues as Record<string, unknown> | null) ?? undefined,
      performedById: row.performedById ?? undefined,
      createdAt: row.createdAt.toISOString(),
    };
  }
}

@Injectable()
export class PrismaIdempotencyKeyRepository implements IdempotencyKeyRepository {
  constructor(private readonly prisma: PrismaService) {}

  async find(args: {
    key: string;
    userId: string;
    method: string;
    path: string;
  }): Promise<IdempotencyRecord | undefined> {
    const row = await this.prisma.idempotencyKey.findUnique({
      where: {
        key_userId_method_path: {
          key: args.key,
          userId: args.userId,
          method: args.method,
          path: args.path,
        },
      },
    });
    return row ? this.toEntity(row) : undefined;
  }

  async create(record: IdempotencyRecord): Promise<IdempotencyRecord> {
    const row = await this.prisma.idempotencyKey.create({
      data: {
        id: record.id,
        key: record.key,
        userId: record.userId,
        method: record.method,
        path: record.path,
        requestHash: record.requestHash,
        statusCode: record.statusCode,
        responseBody: (record.responseBody ?? Prisma.JsonNull) as Prisma.InputJsonValue,
        expiresAt: new Date(record.expiresAt),
      },
    });
    return this.toEntity(row);
  }

  private toEntity(row: IdempotencyRow): IdempotencyRecord {
    return {
      id: row.id,
      key: row.key,
      userId: row.userId,
      method: row.method,
      path: row.path,
      requestHash: row.requestHash,
      statusCode: row.statusCode,
      responseBody: row.responseBody,
      createdAt: row.createdAt.toISOString(),
      expiresAt: row.expiresAt.toISOString(),
    };
  }
}
