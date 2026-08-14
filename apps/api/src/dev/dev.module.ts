import { Module } from '@nestjs/common';
import { DevSeederService } from './dev-seeder.service';

/**
 * Development-only helpers. The seeder self-guards on `SEED_DEMO_DATA` and
 * environment, so it is safe to register unconditionally. Repositories are
 * provided globally by PersistenceModule.
 */
@Module({
  providers: [DevSeederService],
})
export class DevModule {}
