import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppointmentsModule } from './appointments/appointments.module';
import { AuthModule } from './auth/auth.module';
import { AUTH_CONFIG_KEY, loadAuthConfig } from './auth/auth.config';
import { ClinicModule } from './clinic/clinic.module';
import { loadAppConfig, APP_CONFIG_KEY } from './config/app-config';
import { DataRightsModule } from './data-rights/data-rights.module';
import { DevModule } from './dev/dev.module';
import { EventsModule } from './events/event-bus';
import { HealthModule } from './health/health.module';
import { LegalModule } from './legal/legal.module';
import { NotificationsModule } from './notifications/notifications.module';
import { PersistenceModule } from './persistence/persistence.module';
import { PatientsModule } from './patients/patients.module';
import { ProfileModule } from './profile/profile.module';
import { WaitingListModule } from './waiting-list/waiting-list.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      load: [
        () => ({ [APP_CONFIG_KEY]: loadAppConfig() }),
        () => ({ [AUTH_CONFIG_KEY]: loadAuthConfig() }),
      ],
    }),
    // Binds all repository ports (auth + clinic) to in-memory or Prisma
    // adapters based on PERSISTENCE_DRIVER. Global, so it must be imported first.
    PersistenceModule.forRoot(),
    // In-process event bus (global) decoupling producers from consumers.
    EventsModule,
    // AuthModule registers the global authentication + authorization guards
    // (SessionAuthGuard then RolesGuard) and the Phase 2 auth endpoints.
    AuthModule,
    ClinicModule,
    AppointmentsModule,
    PatientsModule,
    ProfileModule,
    DataRightsModule,
    WaitingListModule,
    LegalModule,
    NotificationsModule,
    HealthModule,
    DevModule,
  ],
})
export class AppModule {}
