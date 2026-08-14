import { Injectable } from '@nestjs/common';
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

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

/** True when [aStart, aEnd) and [bStart, bEnd) overlap (half-open intervals). */
function overlaps(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return aStart < bEnd && bStart < aEnd;
}

@Injectable()
export class InMemoryAppointmentRepository implements AppointmentRepository {
  private readonly store = new Map<string, Appointment>();

  async findById(id: string): Promise<Appointment | undefined> {
    const row = this.store.get(id);
    return row ? clone(row) : undefined;
  }

  async list(query?: AppointmentQuery): Promise<Appointment[]> {
    let rows = [...this.store.values()];
    if (query?.patientId) rows = rows.filter((a) => a.patientId === query.patientId);
    if (query?.practitionerId) {
      rows = rows.filter((a) => a.practitionerId === query.practitionerId);
    }
    if (query?.statuses) rows = rows.filter((a) => query.statuses!.includes(a.status));
    if (query?.from) rows = rows.filter((a) => a.startAt >= query.from!);
    if (query?.to) rows = rows.filter((a) => a.startAt < query.to!);
    rows.sort((a, b) => a.startAt.localeCompare(b.startAt));
    return rows.map(clone);
  }

  async book(appointment: Appointment, options: { maxConcurrent: number }): Promise<Appointment> {
    // No `await` between the overlap check and the insert: the JS event loop
    // makes this a critical section, so concurrent bookings cannot interleave.
    const concurrent = this.activeOverlapping({
      practitionerId: appointment.practitionerId,
      blockStartAt: appointment.blockStartAt,
      blockEndAt: appointment.blockEndAt,
    }).length;
    if (concurrent >= options.maxConcurrent) {
      throw new AppointmentOverlapError();
    }
    this.store.set(appointment.id, clone(appointment));
    return clone(appointment);
  }

  async update(id: string, patch: Partial<Appointment>): Promise<Appointment> {
    const existing = this.store.get(id);
    if (!existing) throw new AppointmentOverlapError(`Appointment ${id} not found`);
    const updated = { ...existing, ...patch, id, updatedAt: new Date().toISOString() };
    this.store.set(id, updated);
    return clone(updated);
  }

  async findActiveOverlapping(args: {
    practitionerId: string;
    blockStartAt: string;
    blockEndAt: string;
    excludeId?: string;
  }): Promise<Appointment[]> {
    return this.activeOverlapping(args).map(clone);
  }

  private activeOverlapping(args: {
    practitionerId: string;
    blockStartAt: string;
    blockEndAt: string;
    excludeId?: string;
  }): Appointment[] {
    return [...this.store.values()].filter(
      (a) =>
        a.id !== args.excludeId &&
        a.practitionerId === args.practitionerId &&
        ACTIVE_APPOINTMENT_STATUSES.includes(a.status) &&
        overlaps(a.blockStartAt, a.blockEndAt, args.blockStartAt, args.blockEndAt),
    );
  }
}

@Injectable()
export class InMemoryAppointmentHistoryRepository implements AppointmentHistoryRepository {
  private readonly store: AppointmentHistoryEntry[] = [];

  async append(entry: AppointmentHistoryEntry): Promise<AppointmentHistoryEntry> {
    this.store.push(clone(entry));
    return clone(entry);
  }

  async listByAppointment(appointmentId: string): Promise<AppointmentHistoryEntry[]> {
    return this.store
      .filter((e) => e.appointmentId === appointmentId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .map(clone);
  }
}

@Injectable()
export class InMemoryIdempotencyKeyRepository implements IdempotencyKeyRepository {
  private readonly store = new Map<string, IdempotencyRecord>();

  private keyOf(args: { key: string; userId: string; method: string; path: string }): string {
    return [args.key, args.userId, args.method, args.path].join('\u0000');
  }

  async find(args: {
    key: string;
    userId: string;
    method: string;
    path: string;
  }): Promise<IdempotencyRecord | undefined> {
    const row = this.store.get(this.keyOf(args));
    return row ? clone(row) : undefined;
  }

  async create(record: IdempotencyRecord): Promise<IdempotencyRecord> {
    this.store.set(this.keyOf(record), clone(record));
    return clone(record);
  }
}
