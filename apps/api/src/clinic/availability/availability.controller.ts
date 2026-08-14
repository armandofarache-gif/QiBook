import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Role } from '@qibook/shared-types';
import { Roles } from '../../auth/rbac';
import { AvailabilityService } from './availability.service';
import {
  CreateAvailabilityRuleDto,
  UpdateAvailabilityRuleDto,
  UpsertExceptionDto,
} from './dto/availability.dto';

/** Admin management of working hours and exceptions (spec §8, §26.4). */
@ApiTags('admin-availability')
@Roles(Role.Admin)
@Controller('admin/practitioners/:practitionerId')
export class AvailabilityController {
  constructor(private readonly service: AvailabilityService) {}

  @Get('availability-rules')
  async listRules(@Param('practitionerId') practitionerId: string) {
    return this.service.listRules(practitionerId);
  }

  @Post('availability-rules')
  async createRule(
    @Param('practitionerId') practitionerId: string,
    @Body() dto: CreateAvailabilityRuleDto,
  ) {
    return this.service.createRule(practitionerId, dto);
  }

  @Patch('availability-rules/:id')
  async updateRule(@Param('id') id: string, @Body() dto: UpdateAvailabilityRuleDto) {
    return this.service.updateRule(id, dto);
  }

  @Delete('availability-rules/:id')
  @HttpCode(204)
  async removeRule(@Param('id') id: string): Promise<void> {
    await this.service.removeRule(id);
  }

  @Get('availability-exceptions')
  async listExceptions(@Param('practitionerId') practitionerId: string) {
    return this.service.listExceptions(practitionerId);
  }

  @Post('availability-exceptions')
  async upsertException(
    @Param('practitionerId') practitionerId: string,
    @Body() dto: UpsertExceptionDto,
  ) {
    return this.service.upsertException(practitionerId, dto);
  }

  @Delete('availability-exceptions/:id')
  @HttpCode(204)
  async removeException(@Param('id') id: string): Promise<void> {
    await this.service.removeException(id);
  }
}
