import { Inject, Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { Role } from '@qibook/shared-types';
import { APP_CONFIG_KEY, type AppConfig } from '../../config/app-config';
import { USER_REPOSITORY, type UserRepository } from '../persistence/repositories';
import { AdminAuthService } from './admin-auth.service';

/**
 * Optional, development-only seeder. When `ADMIN_SEED_EMAIL` and
 * `ADMIN_SEED_PASSWORD` are set (and the app is not running in production), it
 * ensures a bootstrap admin account exists so the login/MFA flow can be
 * exercised locally. MFA is enrolled on first login via the normal flow.
 */
@Injectable()
export class AdminSeederService implements OnModuleInit {
  private readonly logger = new Logger(AdminSeederService.name);

  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    private readonly adminAuth: AdminAuthService,
    private readonly config: ConfigService,
  ) {}

  async onModuleInit(): Promise<void> {
    const app = this.config.getOrThrow<AppConfig>(APP_CONFIG_KEY);
    if (app.env === 'production') return;

    const email = process.env.ADMIN_SEED_EMAIL?.trim().toLowerCase();
    const password = process.env.ADMIN_SEED_PASSWORD;
    if (!email || !password) return;

    const existing = await this.users.findByEmail(email);
    if (existing) return;

    const user = await this.users.create({
      id: randomUUID(),
      phone: '',
      email,
      firstName: 'רותם',
      lastName: 'בר-אל',
      language: 'he',
      roles: [Role.Admin],
      status: 'active',
      createdAt: new Date().toISOString(),
    });
    await this.adminAuth.provisionAdmin(user.id, password);
    this.logger.warn(`[DEV] Seeded bootstrap admin ${email}. Enroll MFA on first login.`);
  }
}
