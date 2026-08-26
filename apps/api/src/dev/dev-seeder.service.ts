import { Inject, Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { Role } from '@qibook/shared-types';
import { APP_CONFIG_KEY, type AppConfig } from '../config/app-config';
import { USER_REPOSITORY, type UserRepository } from '../auth/persistence/repositories';
import {
  AVAILABILITY_RULE_REPOSITORY,
  PRACTITIONER_REPOSITORY,
  TREATMENT_TYPE_REPOSITORY,
  type AvailabilityRuleRepository,
  type PractitionerRepository,
  type TreatmentTypeRepository,
} from '../clinic/repositories';
import { APPOINTMENT_REPOSITORY, type AppointmentRepository } from '../appointments/repositories';
import type { AppointmentStatus } from '../appointments/entities';

const CLINIC_TIMEZONE = 'Asia/Jerusalem';

interface SeedAppointment {
  patient: number;
  treatment: number;
  /** 0 = Sunday .. 6 = Saturday of the current week. */
  day: number;
  hour: number;
  minute?: number;
  status: AppointmentStatus;
}

/**
 * Optional, development-only demo seeder. When `SEED_DEMO_DATA=true` (and not
 * production), it populates a practitioner, treatment catalogue, a handful of
 * patients, and appointments across the current week so the admin UI has
 * realistic live data. Runs once — skipped if patients already exist.
 */
@Injectable()
export class DevSeederService implements OnModuleInit {
  private readonly logger = new Logger(DevSeederService.name);

  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    @Inject(PRACTITIONER_REPOSITORY) private readonly practitioners: PractitionerRepository,
    @Inject(TREATMENT_TYPE_REPOSITORY) private readonly treatments: TreatmentTypeRepository,
    @Inject(AVAILABILITY_RULE_REPOSITORY)
    private readonly availabilityRules: AvailabilityRuleRepository,
    @Inject(APPOINTMENT_REPOSITORY) private readonly appointments: AppointmentRepository,
    private readonly config: ConfigService,
  ) {}

  async onModuleInit(): Promise<void> {
    const app = this.config.getOrThrow<AppConfig>(APP_CONFIG_KEY);
    if (app.env === 'production') return;
    if (process.env.SEED_DEMO_DATA !== 'true') return;

    const existing = await this.users.listByRole(Role.Patient);
    if (existing.length > 0) return;

    const now = new Date().toISOString();

    const practitioner = await this.practitioners.create({
      id: randomUUID(),
      displayName: 'רותם בר-אל',
      timezone: CLINIC_TIMEZONE,
      active: true,
      createdAt: now,
      updatedAt: now,
    });

    // Weekly working hours Sun–Thu 08:00–18:00 so the booking flow has real slots.
    await Promise.all(
      [0, 1, 2, 3, 4].map((dayOfWeek) =>
        this.availabilityRules.create({
          id: randomUUID(),
          practitionerId: practitioner.id,
          dayOfWeek,
          startTime: '08:00',
          endTime: '18:00',
          maxConcurrent: 1,
          active: true,
          createdAt: now,
          updatedAt: now,
          breaks: [],
        }),
      ),
    );

    const treatmentDefs = [
      { name: 'טווינא', durationMinutes: 60, calendarColor: '#1F7A6C' },
      { name: 'דיקור סיני', durationMinutes: 45, calendarColor: '#C98A2B' },
      { name: 'ייעוץ ראשוני', durationMinutes: 30, calendarColor: '#6B7280' },
    ];
    const treatments = await Promise.all(
      treatmentDefs.map((t) =>
        this.treatments.create({
          id: randomUUID(),
          name: t.name,
          durationMinutes: t.durationMinutes,
          bufferBeforeMinutes: 0,
          bufferAfterMinutes: 0,
          active: true,
          bookableOnline: true,
          requiresManualApproval: false,
          newPatientsOnly: false,
          returningPatientsOnly: false,
          calendarColor: t.calendarColor,
          createdAt: now,
          updatedAt: now,
        }),
      ),
    );

    const patientDefs = [
      { firstName: 'נועה', lastName: 'לוי', phone: '+972501234567' },
      { firstName: 'דוד', lastName: 'כהן', phone: '+972522345678' },
      { firstName: 'מיכל', lastName: 'אברהם', phone: '+972543456789' },
      { firstName: 'יוסי', lastName: 'מזרחי', phone: '+972534567890' },
      { firstName: 'תמר', lastName: 'פרץ', phone: '+972585678901' },
    ];
    const patients = await Promise.all(
      patientDefs.map((p) =>
        this.users.create({
          id: randomUUID(),
          phone: p.phone,
          firstName: p.firstName,
          lastName: p.lastName,
          language: 'he',
          roles: [Role.Patient],
          status: 'active',
          createdAt: now,
        }),
      ),
    );

    const schedule: SeedAppointment[] = [
      { patient: 0, treatment: 0, day: 0, hour: 9, status: 'confirmed' },
      { patient: 1, treatment: 1, day: 0, hour: 11, status: 'confirmed' },
      { patient: 2, treatment: 2, day: 1, hour: 10, status: 'pending' },
      { patient: 3, treatment: 0, day: 1, hour: 16, status: 'confirmed' },
      { patient: 4, treatment: 1, day: 2, hour: 9, minute: 30, status: 'awaiting_confirmation' },
      { patient: 0, treatment: 2, day: 3, hour: 12, status: 'confirmed' },
      { patient: 1, treatment: 0, day: 3, hour: 17, status: 'pending' },
      { patient: 2, treatment: 1, day: 4, hour: 10, status: 'confirmed' },
      { patient: 3, treatment: 0, day: 4, hour: 15, status: 'confirmed' },
    ];

    for (const item of schedule) {
      const start = this.weekSlot(item.day, item.hour, item.minute ?? 0);
      const duration = treatmentDefs[item.treatment].durationMinutes;
      const end = new Date(start.getTime() + duration * 60_000);
      const startAt = start.toISOString();
      const endAt = end.toISOString();
      await this.appointments.book(
        {
          id: randomUUID(),
          patientId: patients[item.patient].id,
          practitionerId: practitioner.id,
          treatmentTypeId: treatments[item.treatment].id,
          startAt,
          endAt,
          blockStartAt: startAt,
          blockEndAt: endAt,
          timezone: CLINIC_TIMEZONE,
          status: item.status,
          source: 'admin',
          createdAt: now,
          updatedAt: now,
        },
        { maxConcurrent: 10 },
      );
    }

    this.logger.warn(
      `[DEV] Seeded demo data: 1 practitioner, ${treatments.length} treatments, ` +
        `${patients.length} patients, ${schedule.length} appointments (current week).`,
    );
  }

  /** A Date at the given day-of-week/hour within the current local week. */
  private weekSlot(day: number, hour: number, minute: number): Date {
    const base = new Date();
    base.setDate(base.getDate() - base.getDay() + day);
    base.setHours(hour, minute, 0, 0);
    return base;
  }
}
