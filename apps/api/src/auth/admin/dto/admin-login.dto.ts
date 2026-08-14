import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsOptional, IsString, Length, MaxLength } from 'class-validator';

export class AdminLoginDto {
  @ApiProperty({ example: 'admin@clinic.example' })
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @ApiProperty({ example: 'correct horse battery staple' })
  @IsString()
  @Length(1, 200)
  password!: string;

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
