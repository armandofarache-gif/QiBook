import { ApiProperty } from '@nestjs/swagger';
import { IsString, Length } from 'class-validator';

/** Fresh one-time code used to reauthenticate a sensitive data-rights action. */
export class ReauthDto {
  @ApiProperty({ description: 'A fresh one-time code sent to the account phone.' })
  @IsString()
  @Length(4, 10)
  code!: string;
}
