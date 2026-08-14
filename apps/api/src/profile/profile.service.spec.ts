import { ConflictException, NotFoundException } from '@nestjs/common';
import { Role } from '@qibook/shared-types';
import { InMemoryUserRepository } from '../auth/persistence/in-memory.repositories';
import type { User } from '../auth/persistence/entities';
import { ProfileService } from './profile.service';

function makeUser(overrides: Partial<User> = {}): User {
  return {
    id: 'user-1',
    phone: '0501112233',
    email: undefined,
    firstName: undefined,
    lastName: undefined,
    language: 'he',
    roles: [Role.Patient],
    status: 'pending_profile',
    createdAt: new Date().toISOString(),
    ...overrides,
  };
}

describe('ProfileService', () => {
  let users: InMemoryUserRepository;
  let service: ProfileService;

  beforeEach(async () => {
    users = new InMemoryUserRepository();
    service = new ProfileService(users);
    await users.create(makeUser());
  });

  it('returns the current profile projection', async () => {
    const me = await service.getMe('user-1');
    expect(me).toMatchObject({ id: 'user-1', phone: '0501112233', status: 'pending_profile' });
  });

  it('throws when the user does not exist', async () => {
    await expect(service.getMe('missing')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('promotes a completed pending profile to active', async () => {
    const updated = await service.updateMe('user-1', {
      firstName: 'Noa',
      lastName: 'Levi',
    });
    expect(updated.status).toBe('active');
    expect(updated.firstName).toBe('Noa');
    expect(updated.lastName).toBe('Levi');
  });

  it('stays pending when only part of the identity is supplied', async () => {
    const updated = await service.updateMe('user-1', { firstName: 'Noa' });
    expect(updated.status).toBe('pending_profile');
  });

  it('rejects an email already used by another user', async () => {
    await users.create(makeUser({ id: 'user-2', phone: '0509998877', email: 'taken@example.com' }));
    await expect(service.updateMe('user-1', { email: 'taken@example.com' })).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('allows clearing the email with null', async () => {
    await users.update('user-1', { email: 'noa@example.com' });
    const updated = await service.updateMe('user-1', { email: null });
    expect(updated.email).toBeUndefined();
  });
});
