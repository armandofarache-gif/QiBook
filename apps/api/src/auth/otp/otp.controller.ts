import { Body, Controller, HttpCode, HttpStatus, Post, Req } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { Public } from '../rbac';
import { buildRequestContext } from '../request-context';
import { RequestOtpDto } from './dto/request-otp.dto';
import { VerifyOtpDto } from './dto/verify-otp.dto';
import { OtpService } from './otp.service';

@ApiTags('auth')
@Controller('auth/otp')
export class OtpController {
  constructor(private readonly otp: OtpService) {}

  @Public()
  @Post('request')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Request a one-time login code for a patient phone number.' })
  request(@Body() dto: RequestOtpDto, @Req() req: Request) {
    return this.otp.request(dto, buildRequestContext(req));
  }

  @Public()
  @Post('verify')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify a one-time code and issue a session.' })
  verify(@Body() dto: VerifyOtpDto, @Req() req: Request) {
    return this.otp.verify(dto, buildRequestContext(req));
  }
}
