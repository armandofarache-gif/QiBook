import { Body, Controller, Get, HttpCode, Param, Post, Req, UseInterceptors } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { AuthenticatedRequest } from '../auth/guards/session-auth.guard';
import { AppointmentsService, type Actor } from './appointments.service';
import {
  BookAppointmentDto,
  CancelAppointmentDto,
  RescheduleAppointmentDto,
} from './dto/appointment.dto';
import { Idempotent } from './idempotency/idempotent.decorator';
import { IdempotencyInterceptor } from './idempotency/idempotency.interceptor';

/** Patient-facing appointment booking and management (spec §10-§12). */
@ApiTags('appointments')
@UseInterceptors(IdempotencyInterceptor)
@Controller('appointments')
export class AppointmentsController {
  constructor(private readonly service: AppointmentsService) {}

  @Post()
  @Idempotent()
  async book(@Body() dto: BookAppointmentDto, @Req() req: AuthenticatedRequest) {
    const actor: Actor = { userId: req.user?.id ?? '', isAdmin: false };
    return this.service.book(
      {
        patientId: actor.userId,
        practitionerId: dto.practitionerId,
        treatmentTypeId: dto.treatmentTypeId,
        startAt: dto.startAt,
        source: 'patient_app',
      },
      actor,
    );
  }

  @Get()
  async list(@Req() req: AuthenticatedRequest) {
    return this.service.list({ patientId: req.user?.id ?? '' });
  }

  @Get(':id')
  async getOne(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.service.getById(id, { userId: req.user?.id ?? '', isAdmin: false });
  }

  @Post(':id/reschedule')
  @Idempotent()
  async reschedule(
    @Param('id') id: string,
    @Body() dto: RescheduleAppointmentDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.reschedule(id, dto.startAt, { userId: req.user?.id ?? '', isAdmin: false });
  }

  @Post(':id/cancel')
  @Idempotent()
  @HttpCode(200)
  async cancel(
    @Param('id') id: string,
    @Body() dto: CancelAppointmentDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.cancel(id, dto, { userId: req.user?.id ?? '', isAdmin: false });
  }
}
