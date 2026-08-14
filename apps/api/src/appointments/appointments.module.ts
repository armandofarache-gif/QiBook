import { Module } from '@nestjs/common';
import { ClinicModule } from '../clinic/clinic.module';
import { AdminAppointmentsController } from './admin-appointments.controller';
import { AppointmentsController } from './appointments.controller';
import { AppointmentsService } from './appointments.service';
import { AvailabilityController } from './availability.controller';
import { AvailabilityService } from './availability.service';
import { IdempotencyInterceptor } from './idempotency/idempotency.interceptor';

/**
 * Appointment engine (spec §10-§12): availability computation, booking with
 * conflict prevention, rescheduling, cancellation, and administrative status
 * transitions. Repository ports are bound globally by PersistenceModule; clinic
 * configuration services are provided by ClinicModule.
 */
@Module({
  imports: [ClinicModule],
  controllers: [AvailabilityController, AppointmentsController, AdminAppointmentsController],
  providers: [AvailabilityService, AppointmentsService, IdempotencyInterceptor],
  exports: [AvailabilityService, AppointmentsService],
})
export class AppointmentsModule {}
