import { Controller, Get, Inject } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Role } from '@qibook/shared-types';
import { Roles } from '../auth/rbac';
import { USER_REPOSITORY, type UserRepository } from '../auth/persistence/repositories';

/** Non-sensitive patient projection for admin listing and name resolution. */
interface PatientView {
  id: string;
  firstName?: string;
  lastName?: string;
  phone: string;
  email?: string;
  createdAt: string;
}

/** Admin patient directory: identity lookup for the calendar, dashboard, and roster. */
@ApiTags('admin-patients')
@Roles(Role.Admin)
@Controller('admin/patients')
export class AdminPatientsController {
  constructor(@Inject(USER_REPOSITORY) private readonly users: UserRepository) {}

  @Get()
  async list(): Promise<PatientView[]> {
    const patients = await this.users.listByRole(Role.Patient);
    return patients
      .map((u) => ({
        id: u.id,
        firstName: u.firstName,
        lastName: u.lastName,
        phone: u.phone,
        email: u.email,
        createdAt: u.createdAt,
      }))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }
}
