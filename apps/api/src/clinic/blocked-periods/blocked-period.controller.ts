import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Req } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Role } from '@qibook/shared-types';
import { Roles } from '../../auth/rbac';
import type { AuthenticatedRequest } from '../../auth/guards/session-auth.guard';
import { BlockedPeriodService } from './blocked-period.service';
import { CreateBlockedPeriodDto, UpdateBlockedPeriodDto } from './dto/blocked-period.dto';

/** Admin management of blocked periods (spec §8.2). */
@ApiTags('admin-blocked-periods')
@Roles(Role.Admin)
@Controller('admin/practitioners/:practitionerId/blocked-periods')
export class BlockedPeriodController {
  constructor(private readonly service: BlockedPeriodService) {}

  @Get()
  async list(@Param('practitionerId') practitionerId: string) {
    return this.service.list(practitionerId);
  }

  @Post()
  async create(
    @Param('practitionerId') practitionerId: string,
    @Body() dto: CreateBlockedPeriodDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.create(practitionerId, dto, req.user?.id);
  }

  @Patch(':id')
  async update(@Param('id') id: string, @Body() dto: UpdateBlockedPeriodDto) {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id') id: string): Promise<void> {
    await this.service.remove(id);
  }
}
