import { Body, Controller, Get, Param, Put, Query } from '@nestjs/common';
import { ApiQuery, ApiTags } from '@nestjs/swagger';
import { Role } from '@qibook/shared-types';
import { Public, Roles } from '../../auth/rbac';
import { SetHolidayBehaviorDto } from './dto/holiday.dto';
import { HolidayService } from './holiday.service';

/** Public holiday calendar (spec §9). */
@ApiTags('holidays')
@Controller('holidays')
export class HolidayController {
  constructor(private readonly service: HolidayService) {}

  @Public()
  @Get()
  @ApiQuery({ name: 'from', required: false, example: '2026-01-01' })
  @ApiQuery({ name: 'to', required: false, example: '2026-12-31' })
  async list(@Query('from') from?: string, @Query('to') to?: string) {
    return this.service.list(from, to);
  }
}

/** Admin per-holiday behavior configuration (spec §9.1). */
@ApiTags('admin-holidays')
@Roles(Role.Admin)
@Controller('admin/holidays')
export class AdminHolidayController {
  constructor(private readonly service: HolidayService) {}

  @Get()
  async list() {
    return this.service.list();
  }

  @Put(':id/behavior')
  async setBehavior(@Param('id') id: string, @Body() dto: SetHolidayBehaviorDto) {
    return this.service.setBehavior(id, dto);
  }
}
