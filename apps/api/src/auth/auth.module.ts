import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { APP_CONFIG_KEY, type AppConfig } from '../config/app-config';
import { RolesGuard } from './rbac';
import { AuditLogService } from './audit/audit-log.service';
import { AdminAuditController } from './audit/admin-audit.controller';
import { SessionAuthGuard } from './guards/session-auth.guard';
import { InMemoryRateLimiter, RATE_LIMITER } from './rate-limit/rate-limiter';
import { OtpController } from './otp/otp.controller';
import { OtpService } from './otp/otp.service';
import {
  ConsoleOtpSender,
  OTP_SENDER,
  UnconfiguredOtpSender,
  type OtpSender,
} from './otp/otp-sender';
import { AdminAuthController } from './admin/admin-auth.controller';
import { AdminAuthService } from './admin/admin-auth.service';
import { AdminSeederService } from './admin/admin-seeder.service';
import { SessionController } from './sessions/session.controller';
import { SessionService } from './sessions/session.service';

/**
 * Authentication module (spec §5). Repository ports are bound globally by
 * PersistenceModule (in-memory for tests, Prisma at runtime), so this module
 * only wires its own controllers, services and guards. Two global guards are
 * registered here in order: authentication (SessionAuthGuard) then
 * authorization (RolesGuard).
 */
@Module({
  controllers: [OtpController, AdminAuthController, SessionController, AdminAuditController],
  providers: [
    // Cross-cutting services.
    { provide: RATE_LIMITER, useClass: InMemoryRateLimiter },
    {
      provide: OTP_SENDER,
      inject: [ConfigService],
      useFactory: (config: ConfigService): OtpSender => {
        const app = config.getOrThrow<AppConfig>(APP_CONFIG_KEY);
        // A real provider is wired in Phase 7; production refuses to fake sends.
        return app.env === 'production' ? new UnconfiguredOtpSender() : new ConsoleOtpSender();
      },
    },
    AuditLogService,
    SessionService,
    OtpService,
    AdminAuthService,
    AdminSeederService,
    // Global guards: authentication runs before authorization.
    { provide: APP_GUARD, useClass: SessionAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
  exports: [SessionService, AuditLogService, OtpService],
})
export class AuthModule {}
