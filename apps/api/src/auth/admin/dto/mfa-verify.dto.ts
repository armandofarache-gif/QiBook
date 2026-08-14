import { ApiProperty } from '@nestjs/swagger';
import { IsString, Length, Matches } from 'class-validator';

export class MfaVerifyDto {
  @ApiProperty({ description: 'Challenge token returned by /auth/admin/login.' })
  @IsString()
  @Length(16, 512)
  challengeToken!: string;

  @ApiProperty({ example: '123456', description: 'TOTP code from the authenticator app.' })
  @IsString()
  @Matches(/^\d{6,8}$/, { message: 'code must be a 6-8 digit TOTP' })
  code!: string;
}
