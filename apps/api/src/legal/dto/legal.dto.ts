import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsISO8601, IsOptional, IsString, Length, MaxLength } from 'class-validator';
import { LEGAL_DOCUMENT_TYPES, LEGAL_LOCALES } from '../entities';

export class LegalLocaleQueryDto {
  @ApiPropertyOptional({ enum: LEGAL_LOCALES, example: 'he', description: 'Defaults to Hebrew.' })
  @IsOptional()
  @IsIn(LEGAL_LOCALES)
  locale?: string;
}

export class AdminLegalQueryDto {
  @ApiPropertyOptional({ enum: LEGAL_DOCUMENT_TYPES })
  @IsOptional()
  @IsIn(LEGAL_DOCUMENT_TYPES)
  type?: (typeof LEGAL_DOCUMENT_TYPES)[number];

  @ApiPropertyOptional({ enum: LEGAL_LOCALES })
  @IsOptional()
  @IsIn(LEGAL_LOCALES)
  locale?: string;
}

export class CreateLegalDocumentDto {
  @ApiProperty({ enum: LEGAL_DOCUMENT_TYPES })
  @IsIn(LEGAL_DOCUMENT_TYPES)
  type!: (typeof LEGAL_DOCUMENT_TYPES)[number];

  @ApiPropertyOptional({ enum: LEGAL_LOCALES, example: 'he', description: 'Defaults to Hebrew.' })
  @IsOptional()
  @IsIn(LEGAL_LOCALES)
  locale?: string;

  @ApiProperty({ example: '1.0' })
  @IsString()
  @Length(1, 50)
  version!: string;

  @ApiProperty({ example: 'תנאי שימוש' })
  @IsString()
  @Length(1, 200)
  title!: string;

  @ApiProperty({ example: 'ברוכים הבאים ל-QiBook...', description: 'Document body (markdown).' })
  @IsString()
  @Length(1, 100_000)
  body!: string;

  @ApiPropertyOptional({ example: 'markdown', default: 'markdown' })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  contentFormat?: string;

  @ApiPropertyOptional({ example: '2026-09-01T00:00:00.000Z' })
  @IsOptional()
  @IsISO8601()
  effectiveAt?: string;
}
