import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { IsIn, IsISO8601, IsOptional, IsString, Length, MaxLength } from 'class-validator';

const CATEGORIES = ['vacation', 'illness', 'study', 'personal', 'holiday', 'other'] as const;

export class CreateBlockedPeriodDto {
  @ApiProperty({ example: 'Annual leave' })
  @IsString()
  @Length(1, 120)
  title!: string;

  @ApiProperty({ example: '2026-08-01T00:00:00.000Z' })
  @IsISO8601()
  startAt!: string;

  @ApiProperty({ example: '2026-08-14T00:00:00.000Z' })
  @IsISO8601()
  endAt!: string;

  @ApiPropertyOptional({ enum: CATEGORIES, default: 'other' })
  @IsOptional()
  @IsIn(CATEGORIES)
  category?: (typeof CATEGORIES)[number];

  @ApiPropertyOptional({ description: 'Internal-only note (never shown to patients).' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  internalReason?: string;

  @ApiPropertyOptional({ description: 'Optional message shown to patients.' })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  publicReason?: string;

  @ApiPropertyOptional({ description: 'iCalendar RRULE for recurring blocks.' })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  recurrenceRule?: string;
}

export class UpdateBlockedPeriodDto extends PartialType(CreateBlockedPeriodDto) {}
