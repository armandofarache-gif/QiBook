import { ApiProperty, ApiPropertyOptional, OmitType, PartialType } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString, Length, MaxLength } from 'class-validator';

export class CreatePractitionerDto {
  @ApiProperty({ example: 'Dr. Lin Wei' })
  @IsString()
  @Length(1, 120)
  displayName!: string;

  @ApiPropertyOptional({ description: 'Linked user account id.' })
  @IsOptional()
  @IsString()
  userId?: string;

  @ApiPropertyOptional({ example: 'Asia/Jerusalem', default: 'Asia/Jerusalem' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  timezone?: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export class UpdatePractitionerDto extends PartialType(
  OmitType(CreatePractitionerDto, ['userId'] as const),
) {}
