import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  NotFoundException,
  Param,
  Post,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { USER_REPOSITORY, type UserRepository } from '../persistence/repositories';
import { toUserView } from '../user-view';
import type { AuthenticatedRequest } from '../guards/session-auth.guard';
import { SessionService } from './session.service';

@ApiTags('auth')
@ApiBearerAuth()
@Controller('auth')
export class SessionController {
  constructor(
    private readonly sessions: SessionService,
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
  ) {}

  @Get('me')
  @ApiOperation({ summary: 'Return the authenticated user and current session.' })
  async me(@Req() req: AuthenticatedRequest) {
    const user = await this.users.findById(req.user!.id);
    if (!user) throw new NotFoundException();
    return {
      user: toUserView(user),
      session: {
        id: req.authSession!.id,
        deviceId: req.authSession!.deviceId,
        expiresAt: req.authSession!.expiresAt,
      },
    };
  }

  @Get('sessions')
  @ApiOperation({ summary: 'List active sessions for the current user.' })
  async listSessions(@Req() req: AuthenticatedRequest) {
    const sessions = await this.sessions.listSessions(req.user!.id);
    const currentId = req.authSession!.id;
    return sessions.map((s) => ({
      id: s.id,
      deviceId: s.deviceId,
      createdAt: s.createdAt,
      lastSeenAt: s.lastSeenAt,
      expiresAt: s.expiresAt,
      current: s.id === currentId,
    }));
  }

  @Delete('sessions/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Revoke a specific session.' })
  async revokeSession(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    await this.sessions.revokeSession(req.user!.id, id);
  }

  @Post('sessions/revoke-all')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Revoke all other sessions, keeping the current one.' })
  async revokeAll(@Req() req: AuthenticatedRequest) {
    const revoked = await this.sessions.revokeAll(req.user!.id, req.authSession!.id);
    return { revoked };
  }

  @Get('devices')
  @ApiOperation({ summary: 'List known devices for the current user.' })
  async listDevices(@Req() req: AuthenticatedRequest) {
    const devices = await this.sessions.listDevices(req.user!.id);
    const currentDeviceId = req.authSession!.deviceId;
    return devices.map((d) => ({
      id: d.id,
      label: d.label,
      firstSeenAt: d.firstSeenAt,
      lastSeenAt: d.lastSeenAt,
      current: d.id === currentDeviceId,
    }));
  }

  @Delete('devices/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Revoke a device and all of its sessions.' })
  async revokeDevice(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    await this.sessions.revokeDevice(req.user!.id, id);
  }

  @Delete('session')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Log out the current session.' })
  async logout(@Req() req: AuthenticatedRequest) {
    await this.sessions.revokeSession(req.user!.id, req.authSession!.id);
  }
}
