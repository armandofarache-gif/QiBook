import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsString, Length, Matches } from 'class-validator';

export class VerifyOtpDto {
  @ApiProperty({ example: '0501234567', description: 'Mobile phone (local or E.164).' })
  @IsString()
  @Matches(/^(?:\+9725\d{8}|05\d{8})$/, {
    message: 'phone must be a valid Israeli mobile number',
  })
  phone!: string;

  @ApiProperty({ example: '123456', description: 'The one-time code.' })
  @IsString()
  @Matches(/^\d{4,10}$/, { message: 'code must be numeric' })
  code!: string;

  @ApiProperty({ required: false, description: 'Stable client device fingerprint.' })
  @IsOptional()
  @IsString()
  @Length(8, 128)
  deviceFingerprint?: string;

  @ApiProperty({ required: false, description: 'Human-readable device label.' })
  @IsOptional()
  @IsString()
  @Length(1, 80)
  deviceLabel?: string;
}
