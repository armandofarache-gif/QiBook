import { Body, Controller, HttpCode, HttpStatus, Post, Req } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { Public } from '../rbac';
import { buildRequestContext } from '../request-context';
import { AdminAuthService } from './admin-auth.service';
import { AdminLoginDto } from './dto/admin-login.dto';
import { MfaEnrollDto } from './dto/mfa-enroll.dto';
import { MfaVerifyDto } from './dto/mfa-verify.dto';

@ApiTags('auth')
@Controller('auth/admin')
export class AdminAuthController {
  constructor(private readonly adminAuth: AdminAuthService) {}

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Admin password login (step 1 of 2); returns an MFA challenge.' })
  login(@Body() dto: AdminLoginDto, @Req() req: Request) {
    return this.adminAuth.login(
      dto.email,
      dto.password,
      {
        fingerprint: dto.deviceFingerprint ?? `admin:${dto.email.trim().toLowerCase()}`,
        label: dto.deviceLabel,
        userAgent: req.header('user-agent') ?? undefined,
        ip: req.ip,
      },
      buildRequestContext(req),
    );
  }

  @Public()
  @Post('mfa/enroll')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Enroll an authenticator during first login using the MFA challenge.' })
  enroll(@Body() dto: MfaEnrollDto) {
    return this.adminAuth.enrollMfa(dto.challengeToken);
  }

  @Public()
  @Post('mfa/verify')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify the TOTP code (step 2 of 2) and issue an admin session.' })
  verify(@Body() dto: MfaVerifyDto, @Req() req: Request) {
    return this.adminAuth.verifyMfa(dto.challengeToken, dto.code, buildRequestContext(req));
  }
}
