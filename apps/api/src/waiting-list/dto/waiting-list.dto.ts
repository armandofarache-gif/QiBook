import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export class TimeRangeDto {
  @ApiProperty({ example: '09:00', description: 'Local start time (HH:mm).' })
  @Matches(TIME_PATTERN, { message: 'start must be HH:mm' })
  start!: string;

  @ApiProperty({ example: '12:00', description: 'Local end time (HH:mm), exclusive.' })
  @Matches(TIME_PATTERN, { message: 'end must be HH:mm' })
  end!: string;
}

export class JoinWaitingListDto {
  @ApiProperty({ example: 'treatment-uuid' })
  @IsString()
  treatmentTypeId!: string;

  @ApiPropertyOptional({ example: 'practitioner-uuid', description: 'Omit for any practitioner.' })
  @IsOptional()
  @IsString()
  practitionerId?: string;

  @ApiProperty({ example: '2026-08-10', description: 'Earliest acceptable date (YYYY-MM-DD).' })
  @Matches(DATE_PATTERN, { message: 'dateFrom must be YYYY-MM-DD' })
  dateFrom!: string;

  @ApiProperty({ example: '2026-08-31', description: 'Latest acceptable date (YYYY-MM-DD).' })
  @Matches(DATE_PATTERN, { message: 'dateTo must be YYYY-MM-DD' })
  dateTo!: string;

  @ApiPropertyOptional({
    type: [Number],
    example: [0, 1, 2],
    description: 'Preferred days (0=Sun..6=Sat); empty = any day.',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(7)
  @IsInt({ each: true })
  @Min(0, { each: true })
  @Max(6, { each: true })
  daysOfWeek?: number[];

  @ApiPropertyOptional({
    type: [TimeRangeDto],
    description: 'Preferred windows; empty = any time.',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(12)
  @ValidateNested({ each: true })
  @Type(() => TimeRangeDto)
  timeRanges?: TimeRangeDto[];
}

export class AdminWaitingListQueryDto {
  @ApiPropertyOptional({ example: 'treatment-uuid' })
  @IsOptional()
  @IsString()
  treatmentTypeId?: string;
}
