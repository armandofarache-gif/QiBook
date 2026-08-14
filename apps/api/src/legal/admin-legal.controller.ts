import { Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Role } from '@qibook/shared-types';
import { Roles } from '../auth/rbac/roles.decorator';
import { AdminLegalQueryDto, CreateLegalDocumentDto } from './dto/legal.dto';
import { LegalService } from './legal.service';

/** Administrative legal document management (spec §21). */
@ApiTags('admin-legal')
@Roles(Role.Admin)
@Controller('admin/legal/documents')
export class AdminLegalController {
  constructor(private readonly legal: LegalService) {}

  @Get()
  async list(@Query() query: AdminLegalQueryDto) {
    return this.legal.list({ type: query.type, locale: query.locale });
  }

  @Get(':id')
  async getById(@Param('id') id: string) {
    return this.legal.getById(id);
  }

  @Post()
  async create(@Body() dto: CreateLegalDocumentDto) {
    return this.legal.createDraft(dto);
  }

  @Post(':id/publish')
  @HttpCode(200)
  async publish(@Param('id') id: string) {
    return this.legal.publish(id);
  }
}
