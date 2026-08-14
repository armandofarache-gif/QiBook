import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ProfileModule } from '../profile/profile.module';
import { DataRightsController } from './data-rights.controller';
import { DataRightsService } from './data-rights.service';

/**
 * Data-subject rights module (spec §21): export and account deletion. Repository
 * ports are provided globally by PersistenceModule; AuthModule supplies the
 * reauthentication (OtpService) and audit log, ProfileModule the consent
 * projection.
 */
@Module({
  imports: [AuthModule, ProfileModule],
  controllers: [DataRightsController],
  providers: [DataRightsService],
})
export class DataRightsModule {}
