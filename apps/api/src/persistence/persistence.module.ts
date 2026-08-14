import { DynamicModule, Global, Module, Provider } from '@nestjs/common';
import {
  ADMIN_CREDENTIAL_REPOSITORY,
  DEVICE_REPOSITORY,
  OTP_CHALLENGE_REPOSITORY,
  SESSION_REPOSITORY,
  USER_REPOSITORY,
} from '../auth/persistence/repositories';
import {
  InMemoryAdminCredentialRepository,
  InMemoryDeviceRepository,
  InMemoryOtpChallengeRepository,
  InMemorySessionRepository,
  InMemoryUserRepository,
} from '../auth/persistence/in-memory.repositories';
import {
  PrismaAdminCredentialRepository,
  PrismaDeviceRepository,
  PrismaOtpChallengeRepository,
  PrismaSessionRepository,
  PrismaUserRepository,
} from '../auth/persistence/prisma.repositories';
import {
  AVAILABILITY_EXCEPTION_REPOSITORY,
  AVAILABILITY_RULE_REPOSITORY,
  BLOCKED_PERIOD_REPOSITORY,
  CLINIC_LOCATION_REPOSITORY,
  CLINIC_SETTINGS_REPOSITORY,
  HOLIDAY_REPOSITORY,
  PRACTITIONER_REPOSITORY,
  TREATMENT_TYPE_REPOSITORY,
} from '../clinic/repositories';
import {
  InMemoryAvailabilityExceptionRepository,
  InMemoryAvailabilityRuleRepository,
  InMemoryBlockedPeriodRepository,
  InMemoryClinicLocationRepository,
  InMemoryClinicSettingsRepository,
  InMemoryHolidayRepository,
  InMemoryPractitionerRepository,
  InMemoryTreatmentTypeRepository,
} from '../clinic/persistence/in-memory.repositories';
import {
  PrismaAvailabilityExceptionRepository,
  PrismaAvailabilityRuleRepository,
  PrismaBlockedPeriodRepository,
  PrismaClinicLocationRepository,
  PrismaClinicSettingsRepository,
  PrismaHolidayRepository,
  PrismaPractitionerRepository,
  PrismaTreatmentTypeRepository,
} from '../clinic/persistence/prisma.repositories';
import {
  APPOINTMENT_HISTORY_REPOSITORY,
  APPOINTMENT_REPOSITORY,
  IDEMPOTENCY_KEY_REPOSITORY,
} from '../appointments/repositories';
import {
  InMemoryAppointmentHistoryRepository,
  InMemoryAppointmentRepository,
  InMemoryIdempotencyKeyRepository,
} from '../appointments/persistence/in-memory.repositories';
import {
  PrismaAppointmentHistoryRepository,
  PrismaAppointmentRepository,
  PrismaIdempotencyKeyRepository,
} from '../appointments/persistence/prisma.repositories';
import { CONSENT_REPOSITORY } from '../profile/repositories';
import { InMemoryConsentRepository } from '../profile/persistence/in-memory.repositories';
import { PrismaConsentRepository } from '../profile/persistence/prisma.repositories';
import {
  WAITING_LIST_ENTRY_REPOSITORY,
  WAITING_LIST_OFFER_REPOSITORY,
} from '../waiting-list/repositories';
import {
  InMemoryWaitingListEntryRepository,
  InMemoryWaitingListOfferRepository,
} from '../waiting-list/persistence/in-memory.repositories';
import {
  PrismaWaitingListEntryRepository,
  PrismaWaitingListOfferRepository,
} from '../waiting-list/persistence/prisma.repositories';
import { LEGAL_DOCUMENT_REPOSITORY } from '../legal/repositories';
import { InMemoryLegalDocumentRepository } from '../legal/persistence/in-memory.repositories';
import { PrismaLegalDocumentRepository } from '../legal/persistence/prisma.repositories';
import { NOTIFICATION_REPOSITORY } from '../notifications/repositories';
import { InMemoryNotificationRepository } from '../notifications/persistence/in-memory.repositories';
import { PrismaNotificationRepository } from '../notifications/persistence/prisma.repositories';
import { PrismaService } from '../prisma/prisma.service';

export type PersistenceDriver = 'memory' | 'prisma';

const REPOSITORY_TOKENS = [
  USER_REPOSITORY,
  OTP_CHALLENGE_REPOSITORY,
  ADMIN_CREDENTIAL_REPOSITORY,
  DEVICE_REPOSITORY,
  SESSION_REPOSITORY,
  TREATMENT_TYPE_REPOSITORY,
  CLINIC_LOCATION_REPOSITORY,
  PRACTITIONER_REPOSITORY,
  AVAILABILITY_RULE_REPOSITORY,
  AVAILABILITY_EXCEPTION_REPOSITORY,
  BLOCKED_PERIOD_REPOSITORY,
  HOLIDAY_REPOSITORY,
  CLINIC_SETTINGS_REPOSITORY,
  APPOINTMENT_REPOSITORY,
  APPOINTMENT_HISTORY_REPOSITORY,
  IDEMPOTENCY_KEY_REPOSITORY,
  CONSENT_REPOSITORY,
  WAITING_LIST_ENTRY_REPOSITORY,
  WAITING_LIST_OFFER_REPOSITORY,
  LEGAL_DOCUMENT_REPOSITORY,
  NOTIFICATION_REPOSITORY,
];

const MEMORY_BINDINGS: Provider[] = [
  { provide: USER_REPOSITORY, useClass: InMemoryUserRepository },
  { provide: OTP_CHALLENGE_REPOSITORY, useClass: InMemoryOtpChallengeRepository },
  { provide: ADMIN_CREDENTIAL_REPOSITORY, useClass: InMemoryAdminCredentialRepository },
  { provide: DEVICE_REPOSITORY, useClass: InMemoryDeviceRepository },
  { provide: SESSION_REPOSITORY, useClass: InMemorySessionRepository },
  { provide: TREATMENT_TYPE_REPOSITORY, useClass: InMemoryTreatmentTypeRepository },
  { provide: CLINIC_LOCATION_REPOSITORY, useClass: InMemoryClinicLocationRepository },
  { provide: PRACTITIONER_REPOSITORY, useClass: InMemoryPractitionerRepository },
  { provide: AVAILABILITY_RULE_REPOSITORY, useClass: InMemoryAvailabilityRuleRepository },
  { provide: AVAILABILITY_EXCEPTION_REPOSITORY, useClass: InMemoryAvailabilityExceptionRepository },
  { provide: BLOCKED_PERIOD_REPOSITORY, useClass: InMemoryBlockedPeriodRepository },
  { provide: HOLIDAY_REPOSITORY, useClass: InMemoryHolidayRepository },
  { provide: CLINIC_SETTINGS_REPOSITORY, useClass: InMemoryClinicSettingsRepository },
  { provide: APPOINTMENT_REPOSITORY, useClass: InMemoryAppointmentRepository },
  { provide: APPOINTMENT_HISTORY_REPOSITORY, useClass: InMemoryAppointmentHistoryRepository },
  { provide: IDEMPOTENCY_KEY_REPOSITORY, useClass: InMemoryIdempotencyKeyRepository },
  { provide: CONSENT_REPOSITORY, useClass: InMemoryConsentRepository },
  { provide: WAITING_LIST_ENTRY_REPOSITORY, useClass: InMemoryWaitingListEntryRepository },
  { provide: WAITING_LIST_OFFER_REPOSITORY, useClass: InMemoryWaitingListOfferRepository },
  { provide: LEGAL_DOCUMENT_REPOSITORY, useClass: InMemoryLegalDocumentRepository },
  { provide: NOTIFICATION_REPOSITORY, useClass: InMemoryNotificationRepository },
];

const PRISMA_BINDINGS: Provider[] = [
  PrismaService,
  { provide: USER_REPOSITORY, useClass: PrismaUserRepository },
  { provide: OTP_CHALLENGE_REPOSITORY, useClass: PrismaOtpChallengeRepository },
  { provide: ADMIN_CREDENTIAL_REPOSITORY, useClass: PrismaAdminCredentialRepository },
  { provide: DEVICE_REPOSITORY, useClass: PrismaDeviceRepository },
  { provide: SESSION_REPOSITORY, useClass: PrismaSessionRepository },
  { provide: TREATMENT_TYPE_REPOSITORY, useClass: PrismaTreatmentTypeRepository },
  { provide: CLINIC_LOCATION_REPOSITORY, useClass: PrismaClinicLocationRepository },
  { provide: PRACTITIONER_REPOSITORY, useClass: PrismaPractitionerRepository },
  { provide: AVAILABILITY_RULE_REPOSITORY, useClass: PrismaAvailabilityRuleRepository },
  { provide: AVAILABILITY_EXCEPTION_REPOSITORY, useClass: PrismaAvailabilityExceptionRepository },
  { provide: BLOCKED_PERIOD_REPOSITORY, useClass: PrismaBlockedPeriodRepository },
  { provide: HOLIDAY_REPOSITORY, useClass: PrismaHolidayRepository },
  { provide: CLINIC_SETTINGS_REPOSITORY, useClass: PrismaClinicSettingsRepository },
  { provide: APPOINTMENT_REPOSITORY, useClass: PrismaAppointmentRepository },
  { provide: APPOINTMENT_HISTORY_REPOSITORY, useClass: PrismaAppointmentHistoryRepository },
  { provide: IDEMPOTENCY_KEY_REPOSITORY, useClass: PrismaIdempotencyKeyRepository },
  { provide: CONSENT_REPOSITORY, useClass: PrismaConsentRepository },
  { provide: WAITING_LIST_ENTRY_REPOSITORY, useClass: PrismaWaitingListEntryRepository },
  { provide: WAITING_LIST_OFFER_REPOSITORY, useClass: PrismaWaitingListOfferRepository },
  { provide: LEGAL_DOCUMENT_REPOSITORY, useClass: PrismaLegalDocumentRepository },
  { provide: NOTIFICATION_REPOSITORY, useClass: PrismaNotificationRepository },
];

/**
 * Central persistence wiring (ADR-0011). All repository ports (auth + clinic)
 * are bound here to either in-memory adapters or Prisma adapters, selected by
 * the PERSISTENCE_DRIVER environment variable. Tests default to `memory` so
 * they never require a live database; runtime defaults to `prisma`.
 */
@Global()
@Module({})
export class PersistenceModule {
  static forRoot(): DynamicModule {
    const driver = PersistenceModule.resolveDriver();
    const providers = driver === 'prisma' ? PRISMA_BINDINGS : MEMORY_BINDINGS;
    const exportsList =
      driver === 'prisma' ? [...REPOSITORY_TOKENS, PrismaService] : REPOSITORY_TOKENS;
    return {
      module: PersistenceModule,
      providers,
      exports: exportsList,
    };
  }

  private static resolveDriver(): PersistenceDriver {
    const value = (process.env.PERSISTENCE_DRIVER ?? 'prisma').toLowerCase();
    return value === 'memory' ? 'memory' : 'prisma';
  }
}
