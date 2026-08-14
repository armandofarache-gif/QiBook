import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsISO8601, IsOptional, IsString, Length, Matches, MaxLength } from 'class-validator';

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export class AvailabilityQueryDto {
  @ApiProperty()
  @IsString()
  practitionerId!: string;

  @ApiProperty()
  @IsString()
  treatmentTypeId!: string;

  @ApiProperty({ example: '2026-08-01', description: 'Local start date (YYYY-MM-DD).' })
  @Matches(DATE_REGEX, { message: 'from must be YYYY-MM-DD' })
  from!: string;

  @ApiProperty({ example: '2026-08-31', description: 'Local end date (YYYY-MM-DD).' })
  @Matches(DATE_REGEX, { message: 'to must be YYYY-MM-DD' })
  to!: string;
}

export class BookAppointmentDto {
  @ApiProperty()
  @IsString()
  practitionerId!: string;

  @ApiProperty()
  @IsString()
  treatmentTypeId!: string;

  @ApiProperty({ example: '2026-08-03T07:00:00.000Z', description: 'Slot start (ISO-8601 UTC).' })
  @IsISO8601()
  startAt!: string;
}

export class AdminBookAppointmentDto extends BookAppointmentDto {
  @ApiProperty()
  @IsString()
  patientId!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  operationalNote?: string;
}

export class RescheduleAppointmentDto {
  @ApiProperty({
    example: '2026-08-04T07:00:00.000Z',
    description: 'New slot start (ISO-8601 UTC).',
  })
  @IsISO8601()
  startAt!: string;
}

export class CancelAppointmentDto {
  @ApiPropertyOptional({ example: 'patient_request' })
  @IsOptional()
  @IsString()
  @Length(1, 64)
  reasonCode?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  reason?: string;
}

export class AppointmentListQueryDto {
  @ApiPropertyOptional({ example: '2026-08-01T00:00:00.000Z' })
  @IsOptional()
  @IsISO8601()
  from?: string;

  @ApiPropertyOptional({ example: '2026-09-01T00:00:00.000Z' })
  @IsOptional()
  @IsISO8601()
  to?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  practitionerId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  patientId?: string;
}
