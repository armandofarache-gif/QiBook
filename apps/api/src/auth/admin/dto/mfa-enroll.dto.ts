import { ApiProperty } from '@nestjs/swagger';
import { IsString, Length } from 'class-validator';

export class MfaEnrollDto {
  @ApiProperty({ description: 'Challenge token returned by /auth/admin/login.' })
  @IsString()
  @Length(16, 512)
  challengeToken!: string;
}
