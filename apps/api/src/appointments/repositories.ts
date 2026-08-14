import type {
  Appointment,
  AppointmentHistoryEntry,
  AppointmentStatus,
  IdempotencyRecord,
} from './entities';

/**
 * Repository ports (interfaces) + DI tokens for the appointment engine.
 * In-memory adapters back tests; Prisma adapters back runtime. Bound centrally
 * by PersistenceModule based on PERSISTENCE_DRIVER.
 */

export const APPOINTMENT_REPOSITORY = Symbol('APPOINTMENT_REPOSITORY');
export const APPOINTMENT_HISTORY_REPOSITORY = Symbol('APPOINTMENT_HISTORY_REPOSITORY');
export const IDEMPOTENCY_KEY_REPOSITORY = Symbol('IDEMPOTENCY_KEY_REPOSITORY');

export interface AppointmentQuery {
  patientId?: string;
  practitionerId?: string;
  statuses?: AppointmentStatus[];
  /** Inclusive lower bound on startAt (ISO-8601). */
  from?: string;
  /** Exclusive upper bound on startAt (ISO-8601). */
  to?: string;
}

/** Thrown by an atomic {@link AppointmentRepository.book} when the slot is taken. */
export class AppointmentOverlapError extends Error {
  constructor(message = 'Requested time slot is no longer available') {
    super(message);
    this.name = 'AppointmentOverlapError';
  }
}

export interface AppointmentRepository {
  findById(id: string): Promise<Appointment | undefined>;
  list(query?: AppointmentQuery): Promise<Appointment[]>;
  /**
   * Atomically insert an appointment, rejecting if it would overlap an existing
   * active appointment for the same practitioner beyond `maxConcurrent`. Throws
   * {@link AppointmentOverlapError} on conflict.
   */
  book(appointment: Appointment, options: { maxConcurrent: number }): Promise<Appointment>;
  update(id: string, patch: Partial<Appointment>): Promise<Appointment>;
  /**
   * Active appointments overlapping [blockStartAt, blockEndAt) for a
   * practitioner, excluding `excludeId`. Used for slot computation.
   */
  findActiveOverlapping(args: {
    practitionerId: string;
    blockStartAt: string;
    blockEndAt: string;
    excludeId?: string;
  }): Promise<Appointment[]>;
}

export interface AppointmentHistoryRepository {
  append(entry: AppointmentHistoryEntry): Promise<AppointmentHistoryEntry>;
  listByAppointment(appointmentId: string): Promise<AppointmentHistoryEntry[]>;
}

export interface IdempotencyKeyRepository {
  find(args: {
    key: string;
    userId: string;
    method: string;
    path: string;
  }): Promise<IdempotencyRecord | undefined>;
  create(record: IdempotencyRecord): Promise<IdempotencyRecord>;
}
