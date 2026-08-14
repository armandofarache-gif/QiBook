import { Module } from '@nestjs/common';
import { AdminPatientsController } from './admin-patients.controller';

/** Admin patient directory. Repositories are provided globally by PersistenceModule. */
@Module({
  controllers: [AdminPatientsController],
})
export class PatientsModule {}
