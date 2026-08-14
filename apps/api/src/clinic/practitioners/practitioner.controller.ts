import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Role } from '@qibook/shared-types';
import { Public, Roles } from '../../auth/rbac';
import { CreatePractitionerDto, UpdatePractitionerDto } from './dto/practitioner.dto';
import { PractitionerService } from './practitioner.service';

/** Public list of active practitioners (spec §8). */
@ApiTags('practitioners')
@Controller('practitioners')
export class PractitionerController {
  constructor(private readonly service: PractitionerService) {}

  @Public()
  @Get()
  async list() {
    return this.service.listPublic();
  }
}

/** Admin management of practitioners. */
@ApiTags('admin-practitioners')
@Roles(Role.Admin)
@Controller('admin/practitioners')
export class AdminPractitionerController {
  constructor(private readonly service: PractitionerService) {}

  @Get()
  async list() {
    return this.service.listAll();
  }

  @Get(':id')
  async getOne(@Param('id') id: string) {
    return this.service.getById(id);
  }

  @Post()
  async create(@Body() dto: CreatePractitionerDto) {
    return this.service.create(dto);
  }

  @Patch(':id')
  async update(@Param('id') id: string, @Body() dto: UpdatePractitionerDto) {
    return this.service.update(id, dto);
  }
}
