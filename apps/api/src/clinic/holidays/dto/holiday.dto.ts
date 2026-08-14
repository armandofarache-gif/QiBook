import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, Matches } from 'class-validator';

const BEHAVIORS = ['open_as_usual', 'closed', 'special_hours', 'not_configured'] as const;
const TIME_OF_DAY = /^([01]\d|2[0-3]):[0-5]\d$/;

export class SetHolidayBehaviorDto {
  @ApiProperty({ enum: BEHAVIORS })
  @IsIn(BEHAVIORS)
  status!: (typeof BEHAVIORS)[number];

  @ApiPropertyOptional({ example: '10:00', description: 'Required when status is special_hours.' })
  @IsOptional()
  @Matches(TIME_OF_DAY, { message: 'customStartTime must be HH:mm' })
  customStartTime?: string;

  @ApiPropertyOptional({ example: '14:00', description: 'Required when status is special_hours.' })
  @IsOptional()
  @Matches(TIME_OF_DAY, { message: 'customEndTime must be HH:mm' })
  customEndTime?: string;
}
