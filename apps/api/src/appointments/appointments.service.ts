import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import {
  PRACTITIONER_REPOSITORY,
  TREATMENT_TYPE_REPOSITORY,
  CLINIC_SETTINGS_REPOSITORY,
  type ClinicSettingsRepository,
  type PractitionerRepository,
  type TreatmentTypeRepository,
} from '../clinic/repositories';
import { AvailabilityService } from './availability.service';
import type { Appointment, AppointmentSource, AppointmentStatus } from './entities';
import {
  APPOINTMENT_HISTORY_REPOSITORY,
  APPOINTMENT_REPOSITORY,
  AppointmentOverlapError,
  type AppointmentHistoryRepository,
  type AppointmentQuery,
  type AppointmentRepository,
} from './repositories';
import { canTransition, isActiveStatus } from './state-machine';
import { EventBus } from '../events/event-bus';
import {
  APPOINTMENT_BOOKED_EVENT,
  APPOINTMENT_CANCELLED_EVENT,
  APPOINTMENT_RESCHEDULED_EVENT,
  SLOT_FREED_EVENT,
  type AppointmentLifecycleEvent,
  type SlotFreedEvent,
} from '../events/events';

export interface Actor {
  userId: string;
  isAdmin: boolean;
}

export interface BookAppointmentInput {
  patientId: string;
  practitionerId: string;
  treatmentTypeId: string;
  startAt: string;
  source?: AppointmentSource;
  operationalNote?: string;
}

export interface CancelResult {
  appointment: Appointment;
  lateCancellation: boolean;
}

/** Core appointment engine: booking, rescheduling, cancellation, and
 * administrative status transitions (spec §10-§12). */
@Injectable()
export class AppointmentsService {
  constructor(
    @Inject(APPOINTMENT_REPOSITORY)
    private readonly appointments: AppointmentRepository,
    @Inject(APPOINTMENT_HISTORY_REPOSITORY)
    private readonly history: AppointmentHistoryRepository,
    @Inject(TREATMENT_TYPE_REPOSITORY)
    private readonly treatmentTypes: TreatmentTypeRepository,
    @Inject(PRACTITIONER_REPOSITORY)
    private readonly practitioners: PractitionerRepository,
    @Inject(CLINIC_SETTINGS_REPOSITORY)
    private readonly settings: ClinicSettingsRepository,
    private readonly availability: AvailabilityService,
    private readonly events: EventBus,
  ) {}

  async book(input: BookAppointmentInput, actor: Actor): Promise<Appointment> {
    const treatment = await this.treatmentTypes.findById(input.treatmentTypeId);
    if (!treatment || !treatment.active || treatment.deletedAt) {
      throw new NotFoundException('Treatment type not found');
    }
    if (!actor.isAdmin && !treatment.bookableOnline) {
      throw new ForbiddenException('Treatment type is not bookable online');
    }

    const practitioner = await this.practitioners.findById(input.practitionerId);
    if (!practitioner || !practitioner.active) {
      throw new NotFoundException('Practitioner not found');
    }

    const slot = await this.availability.resolveSlot({
      practitionerId: input.practitionerId,
      treatmentTypeId: input.treatmentTypeId,
      startAt: input.startAt,
    });
    if (!slot) {
      throw new ConflictException('Selected time is not available');
    }

    const settings = await this.settings.get();
    const startMs = new Date(slot.startAt).getTime();
    const endMs = new Date(slot.endAt).getTime();
    const now = new Date().toISOString();
    const status: AppointmentStatus = treatment.requiresManualApproval ? 'pending' : 'confirmed';

    const appointment: Appointment = {
      id: randomUUID(),
      patientId: input.patientId,
      practitionerId: input.practitionerId,
      treatmentTypeId: input.treatmentTypeId,
      locationId: slot.locationId,
      startAt: slot.startAt,
      endAt: slot.endAt,
      blockStartAt: new Date(startMs - treatment.bufferBeforeMinutes * 60_000).toISOString(),
      blockEndAt: new Date(endMs + treatment.bufferAfterMinutes * 60_000).toISOString(),
      timezone: settings.timezone,
      status,
      source: input.source ?? (actor.isAdmin ? 'admin' : 'patient_app'),
      createdById: actor.userId,
      operationalNote: input.operationalNote,
      createdAt: now,
      updatedAt: now,
    };

    let saved: Appointment;
    try {
      saved = await this.appointments.book(appointment, { maxConcurrent: slot.maxConcurrent });
    } catch (error) {
      if (error instanceof AppointmentOverlapError) {
        throw new ConflictException('Selected time is no longer available');
      }
      throw error;
    }

    await this.record(saved.id, 'created', actor.userId, undefined, {
      status: saved.status,
      startAt: saved.startAt,
    });
    // Notify the patient only once the booking is confirmed (not pending approval).
    if (saved.status === 'confirmed') {
      this.events.publish(APPOINTMENT_BOOKED_EVENT, this.lifecycleEvent(saved));
    }
    return saved;
  }

  async list(query: AppointmentQuery): Promise<Appointment[]> {
    return this.appointments.list(query);
  }

  async getById(id: string, actor: Actor): Promise<Appointment> {
    const appointment = await this.appointments.findById(id);
    if (!appointment) throw new NotFoundException('Appointment not found');
    this.assertOwnership(appointment, actor);
    return appointment;
  }

  async reschedule(id: string, startAt: string, actor: Actor): Promise<Appointment> {
    const appointment = await this.appointments.findById(id);
    if (!appointment) throw new NotFoundException('Appointment not found');
    this.assertOwnership(appointment, actor);
    if (!isActiveStatus(appointment.status)) {
      throw new ConflictException('Only active appointments can be rescheduled');
    }

    const settings = await this.settings.get();
    if (!actor.isAdmin) {
      this.assertWithinPolicy(appointment.startAt, settings.minRescheduleHours, 'reschedule');
    }

    const treatment = await this.treatmentTypes.findById(appointment.treatmentTypeId);
    if (!treatment) throw new NotFoundException('Treatment type not found');

    const slot = await this.availability.resolveSlot({
      practitionerId: appointment.practitionerId,
      treatmentTypeId: appointment.treatmentTypeId,
      startAt,
      excludeAppointmentId: id,
    });
    if (!slot) throw new ConflictException('Selected time is not available');

    const startMs = new Date(slot.startAt).getTime();
    const endMs = new Date(slot.endAt).getTime();

    let updated: Appointment;
    try {
      updated = await this.appointments.update(id, {
        previousStartAt: appointment.startAt,
        previousEndAt: appointment.endAt,
        startAt: slot.startAt,
        endAt: slot.endAt,
        blockStartAt: new Date(startMs - treatment.bufferBeforeMinutes * 60_000).toISOString(),
        blockEndAt: new Date(endMs + treatment.bufferAfterMinutes * 60_000).toISOString(),
        status: 'rescheduled',
      });
    } catch (error) {
      if (error instanceof AppointmentOverlapError) {
        throw new ConflictException('Selected time is no longer available');
      }
      throw error;
    }

    await this.record(
      id,
      'rescheduled',
      actor.userId,
      { startAt: appointment.startAt, endAt: appointment.endAt },
      { startAt: updated.startAt, endAt: updated.endAt },
    );
    // The original slot is now vacant; advertise it to the waiting list.
    this.publishSlotFreed(appointment);
    this.events.publish(
      APPOINTMENT_RESCHEDULED_EVENT,
      this.lifecycleEvent(updated, appointment.startAt),
    );
    return updated;
  }

  async cancel(
    id: string,
    input: { reasonCode?: string; reason?: string },
    actor: Actor,
  ): Promise<CancelResult> {
    const appointment = await this.appointments.findById(id);
    if (!appointment) throw new NotFoundException('Appointment not found');
    this.assertOwnership(appointment, actor);
    if (!isActiveStatus(appointment.status)) {
      throw new ConflictException('Appointment is not active');
    }

    const settings = await this.settings.get();
    const hoursUntilStart = (new Date(appointment.startAt).getTime() - Date.now()) / 3_600_000;
    const lateCancellation = hoursUntilStart < settings.minCancelHours;

    const status: AppointmentStatus = actor.isAdmin ? 'cancelled_by_admin' : 'cancelled_by_patient';

    const updated = await this.appointments.update(id, {
      status,
      cancelledAt: new Date().toISOString(),
      cancellationReasonCode: input.reasonCode,
      cancellationReason: input.reason,
    });

    await this.record(
      id,
      'cancelled',
      actor.userId,
      { status: appointment.status },
      { status, lateCancellation },
    );

    // Advertise the freed slot so the waiting list can offer it (spec §13).
    // Fire-and-forget via the event bus to avoid a module cycle.
    this.publishSlotFreed(appointment);
    this.events.publish(APPOINTMENT_CANCELLED_EVENT, this.lifecycleEvent(appointment));
    return { appointment: updated, lateCancellation };
  }

  async approve(id: string, actor: Actor): Promise<Appointment> {
    return this.transition(id, 'confirmed', 'approved', actor);
  }

  async markCompleted(id: string, actor: Actor): Promise<Appointment> {
    return this.transition(id, 'completed', 'completed', actor);
  }

  async markNoShow(id: string, actor: Actor): Promise<Appointment> {
    return this.transition(id, 'no_show', 'no_show', actor);
  }

  async confirmAttendance(id: string, actor: Actor): Promise<Appointment> {
    const appointment = await this.appointments.findById(id);
    if (!appointment) throw new NotFoundException('Appointment not found');
    if (!isActiveStatus(appointment.status)) {
      throw new ConflictException('Appointment is not active');
    }
    const updated = await this.appointments.update(id, {
      status: 'confirmed',
      attendanceConfirmedAt: new Date().toISOString(),
    });
    await this.record(
      id,
      'attendance_confirmed',
      actor.userId,
      { status: appointment.status },
      { status: updated.status },
    );
    return updated;
  }

  private async transition(
    id: string,
    to: AppointmentStatus,
    action: string,
    actor: Actor,
  ): Promise<Appointment> {
    const appointment = await this.appointments.findById(id);
    if (!appointment) throw new NotFoundException('Appointment not found');
    if (!canTransition(appointment.status, to)) {
      throw new ConflictException(`Cannot transition from ${appointment.status} to ${to}`);
    }
    const updated = await this.appointments.update(id, { status: to });
    await this.record(id, action, actor.userId, { status: appointment.status }, { status: to });
    return updated;
  }

  private assertOwnership(appointment: Appointment, actor: Actor): void {
    if (!actor.isAdmin && appointment.patientId !== actor.userId) {
      throw new NotFoundException('Appointment not found');
    }
  }

  /** Broadcast a now-vacant slot to the waiting list (fire-and-forget). */
  private publishSlotFreed(appointment: Appointment): void {
    const freed: SlotFreedEvent = {
      practitionerId: appointment.practitionerId,
      treatmentTypeId: appointment.treatmentTypeId,
      startAt: appointment.startAt,
      endAt: appointment.endAt,
      timezone: appointment.timezone,
    };
    this.events.publish(SLOT_FREED_EVENT, freed);
  }

  /** Build a lifecycle event payload for patient notifications. */
  private lifecycleEvent(
    appointment: Appointment,
    previousStartAt?: string,
  ): AppointmentLifecycleEvent {
    return {
      appointmentId: appointment.id,
      patientId: appointment.patientId,
      practitionerId: appointment.practitionerId,
      treatmentTypeId: appointment.treatmentTypeId,
      startAt: appointment.startAt,
      endAt: appointment.endAt,
      timezone: appointment.timezone,
      previousStartAt,
    };
  }

  private assertWithinPolicy(startAt: string, minHours: number, action: string): void {
    const hoursUntilStart = (new Date(startAt).getTime() - Date.now()) / 3_600_000;
    if (hoursUntilStart < minHours) {
      throw new ForbiddenException(`Cannot ${action} within ${minHours} hours of the appointment`);
    }
  }

  private async record(
    appointmentId: string,
    action: string,
    performedById: string,
    oldValues?: Record<string, unknown>,
    newValues?: Record<string, unknown>,
  ): Promise<void> {
    await this.history.append({
      id: randomUUID(),
      appointmentId,
      action,
      oldValues,
      newValues,
      performedById,
      createdAt: new Date().toISOString(),
    });
  }
}
