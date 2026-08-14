import { Body, Controller, Get, Patch } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Role } from '@qibook/shared-types';
import { Public, Roles } from '../../auth/rbac';
import { ClinicSettingsService } from './clinic-settings.service';
import { UpdateClinicSettingsDto } from './dto/clinic-settings.dto';

/** Public clinic profile (spec §17.4). */
@ApiTags('clinic-settings')
@Controller('clinic-settings')
export class ClinicSettingsController {
  constructor(private readonly service: ClinicSettingsService) {}

  @Public()
  @Get()
  async get() {
    return this.service.get();
  }
}

/** Admin clinic profile management. */
@ApiTags('admin-clinic-settings')
@Roles(Role.Admin)
@Controller('admin/clinic-settings')
export class AdminClinicSettingsController {
  constructor(private readonly service: ClinicSettingsService) {}

  @Get()
  async get() {
    return this.service.get();
  }

  @Patch()
  async update(@Body() dto: UpdateClinicSettingsDto) {
    return this.service.update(dto);
  }
}
