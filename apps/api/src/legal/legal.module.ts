import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AdminLegalController } from './admin-legal.controller';
import { LegalController } from './legal.controller';
import { LegalService } from './legal.service';

/**
 * Legal documents (spec §21): versioned, localized terms/privacy. Patients read
 * the current published version (Hebrew by default); admins draft and publish.
 * Exported so ConsentService can stamp consents with the current version.
 */
@Module({
  imports: [AuthModule],
  controllers: [LegalController, AdminLegalController],
  providers: [LegalService],
  exports: [LegalService],
})
export class LegalModule {}
