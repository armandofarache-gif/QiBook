import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Role } from '@qibook/shared-types';
import { Public, Roles } from '../../auth/rbac';
import { CreateTreatmentTypeDto, UpdateTreatmentTypeDto } from './dto/treatment-type.dto';
import { TreatmentTypeService } from './treatment-type.service';

/** Public catalogue of bookable treatments (spec §7). */
@ApiTags('treatment-types')
@Controller('treatment-types')
export class TreatmentTypeController {
  constructor(private readonly service: TreatmentTypeService) {}

  @Public()
  @Get()
  async list() {
    return this.service.listPublic();
  }
}

/** Admin management of the treatment catalogue (spec §26.3). */
@ApiTags('admin-treatment-types')
@Roles(Role.Admin)
@Controller('admin/treatment-types')
export class AdminTreatmentTypeController {
  constructor(private readonly service: TreatmentTypeService) {}

  @Get()
  async list() {
    return this.service.listAll();
  }

  @Get(':id')
  async getOne(@Param('id') id: string) {
    return this.service.getById(id);
  }

  @Post()
  async create(@Body() dto: CreateTreatmentTypeDto) {
    return this.service.create(dto);
  }

  @Patch(':id')
  async update(@Param('id') id: string, @Body() dto: UpdateTreatmentTypeDto) {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id') id: string): Promise<void> {
    await this.service.remove(id);
  }
}
