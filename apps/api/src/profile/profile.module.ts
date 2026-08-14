import { Module } from '@nestjs/common';
import { LegalModule } from '../legal/legal.module';
import { ConsentService } from './consent.service';
import { MeController } from './me.controller';
import { ProfileService } from './profile.service';

/**
 * Patient profile & consent module (Phase 5). Repository bindings are provided
 * globally by PersistenceModule (ADR-0011); this module only wires the
 * self-service application services and the `/me` controller.
 */
@Module({
  imports: [LegalModule],
  controllers: [MeController],
  providers: [ProfileService, ConsentService],
  exports: [ProfileService, ConsentService],
})
export class ProfileModule {}
