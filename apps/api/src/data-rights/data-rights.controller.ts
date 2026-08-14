import { Body, Controller, Get, HttpCode, Post, Req } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { AuthenticatedRequest } from '../auth/guards/session-auth.guard';
import type { RequestContext } from '../auth/otp/otp.service';
import { DataRightsService } from './data-rights.service';
import { ReauthDto } from './dto/data-rights.dto';

/**
 * Patient data-subject rights (spec §21): export and account deletion. Both
 * mutating/sensitive actions require a fresh one-time code as step-up
 * reauthentication. Request the code first via `POST /auth/otp/request`.
 */
@ApiTags('me')
@Controller('me')
export class DataRightsController {
  constructor(private readonly service: DataRightsService) {}

  @Post('export')
  @HttpCode(200)
  async exportData(@Body() dto: ReauthDto, @Req() req: AuthenticatedRequest) {
    return this.service.exportData(this.userId(req), dto.code, this.context(req));
  }

  @Get('deletion')
  previewDeletion() {
    return this.service.previewDeletion();
  }

  @Post('deletion')
  @HttpCode(200)
  async confirmDeletion(@Body() dto: ReauthDto, @Req() req: AuthenticatedRequest) {
    return this.service.confirmDeletion(this.userId(req), dto.code, this.context(req));
  }

  private userId(req: AuthenticatedRequest): string {
    return req.user?.id ?? '';
  }

  private context(req: AuthenticatedRequest): RequestContext {
    return { ip: req.ip, userAgent: req.headers['user-agent'] };
  }
}
