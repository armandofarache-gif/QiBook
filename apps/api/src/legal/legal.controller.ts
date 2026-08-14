import { Controller, Get, NotFoundException, Param, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Public } from '../auth/rbac';
import { LEGAL_DOCUMENT_TYPES, type LegalDocumentType } from './entities';
import { LegalLocaleQueryDto } from './dto/legal.dto';
import { LegalService } from './legal.service';

/**
 * Public legal documents (spec §21). Readable without authentication so the
 * onboarding flow can present terms/privacy before login. Hebrew by default.
 */
@ApiTags('legal')
@Controller('legal/documents')
export class LegalController {
  constructor(private readonly legal: LegalService) {}

  @Public()
  @Get()
  async listCurrent(@Query() query: LegalLocaleQueryDto) {
    return this.legal.listCurrent(query.locale);
  }

  @Public()
  @Get(':type')
  async getCurrent(@Param('type') type: string, @Query() query: LegalLocaleQueryDto) {
    return this.legal.getCurrent(this.assertType(type), query.locale);
  }

  private assertType(type: string): LegalDocumentType {
    if (!(LEGAL_DOCUMENT_TYPES as readonly string[]).includes(type)) {
      // 404 rather than 400: unknown type reads as "no such document".
      throw new NotFoundException('Legal document not found');
    }
    return type as LegalDocumentType;
  }
}
