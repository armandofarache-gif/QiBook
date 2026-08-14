import { Body, Controller, Get, HttpCode, Param, Post, Query, Req } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Role } from '@qibook/shared-types';
import { Roles } from '../auth/rbac';
import type { AuthenticatedRequest } from '../auth/guards/session-auth.guard';
import { AppointmentsService, type Actor } from './appointments.service';
import { ACTIVE_APPOINTMENT_STATUSES } from './entities';
import {
  AdminBookAppointmentDto,
  AppointmentListQueryDto,
  CancelAppointmentDto,
  RescheduleAppointmentDto,
} from './dto/appointment.dto';

function adminActor(req: AuthenticatedRequest): Actor {
  return { userId: req.user?.id ?? '', isAdmin: true };
}

/** Administrative appointment management (spec §26.5). */
@ApiTags('admin-appointments')
@Roles(Role.Admin)
@Controller('admin/appointments')
export class AdminAppointmentsController {
  constructor(private readonly service: AppointmentsService) {}

  @Post()
  async book(@Body() dto: AdminBookAppointmentDto, @Req() req: AuthenticatedRequest) {
    return this.service.book(
      {
        patientId: dto.patientId,
        practitionerId: dto.practitionerId,
        treatmentTypeId: dto.treatmentTypeId,
        startAt: dto.startAt,
        operationalNote: dto.operationalNote,
        source: 'admin',
      },
      adminActor(req),
    );
  }

  @Get()
  async list(@Query() query: AppointmentListQueryDto) {
    return this.service.list({
      practitionerId: query.practitionerId,
      patientId: query.patientId,
      from: query.from,
      to: query.to,
    });
  }

  @Get('active')
  async listActive(@Query() query: AppointmentListQueryDto) {
    return this.service.list({
      practitionerId: query.practitionerId,
      patientId: query.patientId,
      statuses: ACTIVE_APPOINTMENT_STATUSES,
    });
  }

  @Get(':id')
  async getOne(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.service.getById(id, adminActor(req));
  }

  @Post(':id/reschedule')
  async reschedule(
    @Param('id') id: string,
    @Body() dto: RescheduleAppointmentDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.reschedule(id, dto.startAt, adminActor(req));
  }

  @Post(':id/cancel')
  @HttpCode(200)
  async cancel(
    @Param('id') id: string,
    @Body() dto: CancelAppointmentDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.cancel(id, dto, adminActor(req));
  }

  @Post(':id/approve')
  async approve(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.service.approve(id, adminActor(req));
  }

  @Post(':id/complete')
  async complete(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.service.markCompleted(id, adminActor(req));
  }

  @Post(':id/no-show')
  async noShow(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.service.markNoShow(id, adminActor(req));
  }

  @Post(':id/confirm-attendance')
  async confirmAttendance(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.service.confirmAttendance(id, adminActor(req));
  }
}
