import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  Length,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { CONSENT_TYPES } from '../entities';

const LANGUAGES = ['he', 'en'] as const;

export class UpdateProfileDto {
  @ApiPropertyOptional({ example: 'Noa' })
  @IsOptional()
  @IsString()
  @Length(1, 100)
  firstName?: string;

  @ApiPropertyOptional({ example: 'Levi' })
  @IsOptional()
  @IsString()
  @Length(1, 100)
  lastName?: string;

  @ApiPropertyOptional({ example: 'noa@example.com', nullable: true })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsEmail()
  @MaxLength(254)
  email?: string | null;

  @ApiPropertyOptional({ enum: LANGUAGES, example: 'he' })
  @IsOptional()
  @IsIn(LANGUAGES)
  language?: string;
}

export class RecordConsentDto {
  @ApiProperty({ enum: CONSENT_TYPES })
  @IsIn(CONSENT_TYPES)
  type!: (typeof CONSENT_TYPES)[number];

  @ApiProperty({ enum: ['granted', 'withdrawn'] })
  @IsIn(['granted', 'withdrawn'])
  status!: 'granted' | 'withdrawn';

  @ApiPropertyOptional({ example: 'v1.2', description: 'Version of the agreed document.' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  documentVersion?: string;
}
