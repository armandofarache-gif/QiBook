import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

const TIME_OF_DAY = /^([01]\d|2[0-3]):[0-5]\d$/;
const CALENDAR_DATE = /^\d{4}-\d{2}-\d{2}$/;

export class BreakDto {
  @ApiProperty({ example: '12:00' })
  @Matches(TIME_OF_DAY, { message: 'startTime must be HH:mm' })
  startTime!: string;

  @ApiProperty({ example: '12:30' })
  @Matches(TIME_OF_DAY, { message: 'endTime must be HH:mm' })
  endTime!: string;
}

export class CreateAvailabilityRuleDto {
  @ApiProperty({ example: 0, description: '0 = Sunday .. 6 = Saturday.' })
  @IsInt()
  @Min(0)
  @Max(6)
  dayOfWeek!: number;

  @ApiProperty({ example: '09:00' })
  @Matches(TIME_OF_DAY, { message: 'startTime must be HH:mm' })
  startTime!: string;

  @ApiProperty({ example: '17:00' })
  @Matches(TIME_OF_DAY, { message: 'endTime must be HH:mm' })
  endTime!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  locationId?: string;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  maxConcurrent?: number;

  @ApiPropertyOptional({ example: '2026-01-01' })
  @IsOptional()
  @Matches(CALENDAR_DATE, { message: 'effectiveFrom must be YYYY-MM-DD' })
  effectiveFrom?: string;

  @ApiPropertyOptional({ example: '2026-12-31' })
  @IsOptional()
  @Matches(CALENDAR_DATE, { message: 'effectiveTo must be YYYY-MM-DD' })
  effectiveTo?: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  active?: boolean;

  @ApiPropertyOptional({ type: [BreakDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => BreakDto)
  breaks?: BreakDto[];
}

export class UpdateAvailabilityRuleDto extends PartialType(CreateAvailabilityRuleDto) {}

export class UpsertExceptionDto {
  @ApiProperty({ example: '2026-04-13' })
  @Matches(CALENDAR_DATE, { message: 'date must be YYYY-MM-DD' })
  date!: string;

  @ApiProperty({ description: 'Whether the clinic is open on this date.' })
  @IsBoolean()
  isOpen!: boolean;

  @ApiPropertyOptional({ example: '10:00', description: 'Required when isOpen is true.' })
  @IsOptional()
  @Matches(TIME_OF_DAY, { message: 'startTime must be HH:mm' })
  startTime?: string;

  @ApiPropertyOptional({ example: '14:00', description: 'Required when isOpen is true.' })
  @IsOptional()
  @Matches(TIME_OF_DAY, { message: 'endTime must be HH:mm' })
  endTime?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  locationId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(300)
  reason?: string;
}
