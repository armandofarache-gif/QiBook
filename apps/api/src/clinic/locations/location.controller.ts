import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Role } from '@qibook/shared-types';
import { Public, Roles } from '../../auth/rbac';
import { CreateLocationDto, UpdateLocationDto } from './dto/location.dto';
import { LocationService } from './location.service';

/** Public list of active clinic locations (spec §17.4). */
@ApiTags('locations')
@Controller('locations')
export class LocationController {
  constructor(private readonly service: LocationService) {}

  @Public()
  @Get()
  async list() {
    return this.service.listPublic();
  }
}

/** Admin management of clinic locations. */
@ApiTags('admin-locations')
@Roles(Role.Admin)
@Controller('admin/locations')
export class AdminLocationController {
  constructor(private readonly service: LocationService) {}

  @Get()
  async list() {
    return this.service.listAll();
  }

  @Get(':id')
  async getOne(@Param('id') id: string) {
    return this.service.getById(id);
  }

  @Post()
  async create(@Body() dto: CreateLocationDto) {
    return this.service.create(dto);
  }

  @Patch(':id')
  async update(@Param('id') id: string, @Body() dto: UpdateLocationDto) {
    return this.service.update(id, dto);
  }
}
