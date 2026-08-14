import { Body, Controller, Get, Patch, Post, Req } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { AuthenticatedRequest } from '../auth/guards/session-auth.guard';
import { ConsentService } from './consent.service';
import { ProfileService } from './profile.service';
import { RecordConsentDto, UpdateProfileDto } from './dto/profile.dto';

/**
 * Patient self-service surface (Phase 5): profile identity/contact/preferences
 * and consent records. All routes operate on the authenticated principal.
 */
@ApiTags('me')
@Controller('me')
export class MeController {
  constructor(
    private readonly profile: ProfileService,
    private readonly consents: ConsentService,
  ) {}

  @Get()
  async getMe(@Req() req: AuthenticatedRequest) {
    return this.profile.getMe(this.userId(req));
  }

  @Patch()
  async updateMe(@Body() dto: UpdateProfileDto, @Req() req: AuthenticatedRequest) {
    return this.profile.updateMe(this.userId(req), dto);
  }

  @Get('consents')
  async getConsents(@Req() req: AuthenticatedRequest) {
    return this.consents.getCurrent(this.userId(req));
  }

  @Post('consents')
  async recordConsent(@Body() dto: RecordConsentDto, @Req() req: AuthenticatedRequest) {
    return this.consents.record(
      this.userId(req),
      { type: dto.type, status: dto.status, documentVersion: dto.documentVersion },
      {
        source: 'patient_app',
        ip: req.ip,
        userAgent: req.headers['user-agent'],
      },
    );
  }

  @Get('consents/history')
  async getConsentHistory(@Req() req: AuthenticatedRequest) {
    return this.consents.history(this.userId(req));
  }

  private userId(req: AuthenticatedRequest): string {
    return req.user?.id ?? '';
  }
}
