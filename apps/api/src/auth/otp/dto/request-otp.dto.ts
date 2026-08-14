import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsString, Length, Matches, MaxLength } from 'class-validator';

/**
 * Israeli mobile numbers, accepted in local (`05XXXXXXXX`) or E.164
 * (`+9725XXXXXXXX`) form. Server normalizes to E.164 before use.
 */
export class RequestOtpDto {
  @ApiProperty({ example: '0501234567', description: 'Mobile phone (local or E.164).' })
  @IsString()
  @Matches(/^(?:\+9725\d{8}|05\d{8})$/, {
    message: 'phone must be a valid Israeli mobile number',
  })
  phone!: string;

  @ApiProperty({ required: false, description: 'Preferred UI language (BCP-47).', example: 'he' })
  @IsOptional()
  @IsString()
  @MaxLength(10)
  language?: string;

  @ApiProperty({ required: false, description: 'Stable client device fingerprint.' })
  @IsOptional()
  @IsString()
  @Length(8, 128)
  deviceFingerprint?: string;
}
