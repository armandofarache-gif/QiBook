import { Role } from '@qibook/shared-types';
import type { User } from './persistence/entities';

/** Public, non-sensitive projection of a user returned to clients. */
export interface UserView {
  id: string;
  phone: string;
  email?: string;
  firstName?: string;
  lastName?: string;
  language: string;
  roles: Role[];
  status: string;
}

export function toUserView(user: User): UserView {
  return {
    id: user.id,
    phone: user.phone,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    language: user.language,
    roles: user.roles,
    status: user.status,
  };
}
