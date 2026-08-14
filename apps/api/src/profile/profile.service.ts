import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { USER_REPOSITORY, type UserRepository } from '../auth/persistence/repositories';
import type { User } from '../auth/persistence/entities';
import { toUserView, type UserView } from '../auth/user-view';

/** Fields a patient may change on their own profile. */
export interface ProfileUpdate {
  firstName?: string;
  lastName?: string;
  email?: string | null;
  language?: string;
}

/**
 * Patient self-service profile management (Phase 5). Backs the `/me` surface:
 * reading the current profile and updating identity/contact/preference fields.
 * When a `pending_profile` account has supplied the required identity fields it
 * is promoted to `active`.
 */
@Injectable()
export class ProfileService {
  constructor(@Inject(USER_REPOSITORY) private readonly users: UserRepository) {}

  async getMe(userId: string): Promise<UserView> {
    const user = await this.requireUser(userId);
    return toUserView(user);
  }

  async updateMe(userId: string, update: ProfileUpdate): Promise<UserView> {
    const user = await this.requireUser(userId);
    const patch: Partial<User> = {};

    if (update.firstName !== undefined) patch.firstName = update.firstName;
    if (update.lastName !== undefined) patch.lastName = update.lastName;
    if (update.language !== undefined) patch.language = update.language;

    if (update.email !== undefined) {
      const email = update.email ?? undefined;
      if (email) {
        const existing = await this.users.findByEmail(email);
        if (existing && existing.id !== userId) {
          throw new ConflictException('Email address is already in use');
        }
      }
      patch.email = email;
    }

    // Promote a completed profile from pending to active.
    const nextFirstName = patch.firstName ?? user.firstName;
    const nextLastName = patch.lastName ?? user.lastName;
    if (user.status === 'pending_profile' && nextFirstName && nextLastName) {
      patch.status = 'active';
    }

    const updated = await this.users.update(userId, patch);
    return toUserView(updated);
  }

  private async requireUser(userId: string): Promise<User> {
    const user = await this.users.findById(userId);
    if (!user) throw new NotFoundException('User not found');
    return user;
  }
}
