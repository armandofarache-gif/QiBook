import { ConflictException, NotFoundException } from '@nestjs/common';
import {
  InMemoryAvailabilityExceptionRepository,
  InMemoryAvailabilityRuleRepository,
  InMemoryBlockedPeriodRepository,
  InMemoryClinicSettingsRepository,
  InMemoryHolidayRepository,
  InMemoryPractitionerRepository,
  InMemoryTreatmentTypeRepository,
} from '../clinic/persistence/in-memory.repositories';
import { BuiltinHolidayProvider } from '../clinic/holidays/builtin-holiday.provider';
import { HolidayService } from '../clinic/holidays/holiday.service';
import { AppointmentsService, type Actor } from './appointments.service';
import { AvailabilityService } from './availability.service';
import { EventBus } from '../events/event-bus';
import { SLOT_FREED_EVENT } from '../events/events';
import {
  InMemoryAppointmentHistoryRepository,
  InMemoryAppointmentRepository,
} from './persistence/in-memory.repositories';

const PATIENT: Actor = { userId: 'patient-1', isAdmin: false };
const OTHER_PATIENT: Actor = { userId: 'patient-2', isAdmin: false };
const ADMIN: Actor = { userId: 'admin-1', isAdmin: true };

describe('AppointmentsService', () => {
  let treatmentTypes: InMemoryTreatmentTypeRepository;
  let practitioners: InMemoryPractitionerRepository;
  let rules: InMemoryAvailabilityRuleRepository;
  let settings: InMemoryClinicSettingsRepository;
  let appointments: InMemoryAppointmentRepository;
  let service: AppointmentsService;
  let events: EventBus;
  let startAt: string;

  beforeEach(async () => {
    treatmentTypes = new InMemoryTreatmentTypeRepository();
    practitioners = new InMemoryPractitionerRepository();
    rules = new InMemoryAvailabilityRuleRepository();
    const exceptions = new InMemoryAvailabilityExceptionRepository();
    const blocked = new InMemoryBlockedPeriodRepository();
    const holidayRepo = new InMemoryHolidayRepository();
    settings = new InMemoryClinicSettingsRepository();
    appointments = new InMemoryAppointmentRepository();
    const history = new InMemoryAppointmentHistoryRepository();
    const holidayService = new HolidayService(holidayRepo, new BuiltinHolidayProvider());
    events = new EventBus();

    await settings.update({ timezone: 'UTC' });

    await treatmentTypes.create({
      id: 't1',
      name: 'Acupuncture',
      durationMinutes: 60,
      bufferBeforeMinutes: 0,
      bufferAfterMinutes: 0,
      active: true,
      bookableOnline: true,
      requiresManualApproval: false,
      newPatientsOnly: false,
      returningPatientsOnly: false,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    });

    await practitioners.create({
      id: 'p1',
      displayName: 'Dr. Chen',
      timezone: 'UTC',
      active: true,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    });

    // Choose a slot 10 days ahead (satisfies lead time and max-advance window).
    const target = new Date(Date.now() + 10 * 86_400_000);
    const dateStr = target.toISOString().slice(0, 10);
    const weekday = new Date(`${dateStr}T00:00:00Z`).getUTCDay();
    startAt = `${dateStr}T09:00:00.000Z`;

    await rules.create({
      id: 'r1',
      practitionerId: 'p1',
      dayOfWeek: weekday,
      startTime: '09:00',
      endTime: '17:00',
      maxConcurrent: 1,
      active: true,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
      breaks: [],
    });

    const availability = new AvailabilityService(
      treatmentTypes,
      rules,
      exceptions,
      blocked,
      settings,
      appointments,
      holidayService,
    );
    service = new AppointmentsService(
      appointments,
      history,
      treatmentTypes,
      practitioners,
      settings,
      availability,
      events,
    );
  });

  const bookInput = () => ({
    patientId: PATIENT.userId,
    practitionerId: 'p1',
    treatmentTypeId: 't1',
    startAt,
  });

  it('books a confirmed appointment on an available slot', async () => {
    const appt = await service.book(bookInput(), PATIENT);
    expect(appt.status).toBe('confirmed');
    expect(appt.startAt).toBe(startAt);
    expect(appt.patientId).toBe(PATIENT.userId);
  });

  it('rejects a second booking for the same slot with a conflict', async () => {
    await service.book(bookInput(), PATIENT);
    await expect(
      service.book({ ...bookInput(), patientId: OTHER_PATIENT.userId }, OTHER_PATIENT),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('frees the slot after cancellation', async () => {
    const appt = await service.book(bookInput(), PATIENT);
    const result = await service.cancel(appt.id, { reasonCode: 'patient_request' }, PATIENT);
    expect(result.appointment.status).toBe('cancelled_by_patient');
    // Slot is now bookable again.
    const rebooked = await service.book(bookInput(), PATIENT);
    expect(rebooked.status).toBe('confirmed');
  });

  it('reschedules an appointment and records the previous slot', async () => {
    const appt = await service.book(bookInput(), PATIENT);
    const newStart = startAt.replace('T09:00', 'T11:00');
    const published: Array<{ startAt: string }> = [];
    events.subscribe<{ startAt: string }>(SLOT_FREED_EVENT, (p) => {
      published.push(p);
    });
    const updated = await service.reschedule(appt.id, newStart, PATIENT);
    expect(updated.status).toBe('rescheduled');
    expect(updated.startAt).toBe(newStart);
    expect(updated.previousStartAt).toBe(startAt);
    // The original slot is advertised to the waiting list.
    expect(published).toEqual([expect.objectContaining({ startAt })]);
  });

  it("hides another patient's appointment (ownership)", async () => {
    const appt = await service.book(bookInput(), PATIENT);
    await expect(service.getById(appt.id, OTHER_PATIENT)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('rejects booking a non-offered time', async () => {
    await expect(
      service.book({ ...bookInput(), startAt: startAt.replace('T09:00', 'T09:07') }, PATIENT),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('admin can mark an appointment completed', async () => {
    const appt = await service.book(bookInput(), PATIENT);
    const completed = await service.markCompleted(appt.id, ADMIN);
    expect(completed.status).toBe('completed');
  });

  it('rejects invalid status transitions', async () => {
    const appt = await service.book(bookInput(), PATIENT);
    await service.markCompleted(appt.id, ADMIN);
    await expect(service.markNoShow(appt.id, ADMIN)).rejects.toBeInstanceOf(ConflictException);
  });
});
