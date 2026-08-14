import { Injectable } from '@nestjs/common';
import type { Role } from '@qibook/shared-types';
import type { AdminCredential, Device, OtpChallenge, Session, User } from './entities';
import type {
  AdminCredentialRepository,
  DeviceRepository,
  OtpChallengeRepository,
  SessionRepository,
  UserRepository,
} from './repositories';

/**
 * In-memory repository adapters. Suitable for local development and tests; not
 * for multi-instance production use. Phase 3 replaces these with persistent,
 * transactional adapters backed by PostgreSQL.
 */

@Injectable()
export class InMemoryUserRepository implements UserRepository {
  private readonly byId = new Map<string, User>();

  async findById(id: string): Promise<User | undefined> {
    return this.byId.get(id);
  }

  async findByPhone(phone: string): Promise<User | undefined> {
    return [...this.byId.values()].find((u) => u.phone === phone);
  }

  async findByEmail(email: string): Promise<User | undefined> {
    const normalized = email.toLowerCase();
    return [...this.byId.values()].find((u) => u.email?.toLowerCase() === normalized);
  }

  async listByRole(role: Role): Promise<User[]> {
    return [...this.byId.values()]
      .filter((u) => !u.deletedAt && u.roles.includes(role))
      .map((u) => ({ ...u }));
  }

  async create(user: User): Promise<User> {
    this.byId.set(user.id, { ...user });
    return { ...user };
  }

  async update(id: string, patch: Partial<User>): Promise<User> {
    const existing = this.byId.get(id);
    if (!existing) throw new Error(`User ${id} not found`);
    const updated = { ...existing, ...patch };
    this.byId.set(id, updated);
    return { ...updated };
  }
}

@Injectable()
export class InMemoryOtpChallengeRepository implements OtpChallengeRepository {
  private readonly byId = new Map<string, OtpChallenge>();

  async create(challenge: OtpChallenge): Promise<OtpChallenge> {
    this.byId.set(challenge.id, { ...challenge });
    return { ...challenge };
  }

  async findActiveByPhone(phone: string, now: number): Promise<OtpChallenge | undefined> {
    return [...this.byId.values()]
      .filter((c) => c.phone === phone && !c.consumedAt && c.expiresAt > now)
      .sort((a, b) => b.createdAt - a.createdAt)[0];
  }

  async update(id: string, patch: Partial<OtpChallenge>): Promise<OtpChallenge> {
    const existing = this.byId.get(id);
    if (!existing) throw new Error(`OTP challenge ${id} not found`);
    const updated = { ...existing, ...patch };
    this.byId.set(id, updated);
    return { ...updated };
  }
}

@Injectable()
export class InMemoryAdminCredentialRepository implements AdminCredentialRepository {
  private readonly byUserId = new Map<string, AdminCredential>();

  async findByUserId(userId: string): Promise<AdminCredential | undefined> {
    return this.byUserId.get(userId);
  }

  async upsert(credential: AdminCredential): Promise<AdminCredential> {
    this.byUserId.set(credential.userId, { ...credential });
    return { ...credential };
  }

  async update(userId: string, patch: Partial<AdminCredential>): Promise<AdminCredential> {
    const existing = this.byUserId.get(userId);
    if (!existing) throw new Error(`Admin credential for ${userId} not found`);
    const updated = { ...existing, ...patch };
    this.byUserId.set(userId, updated);
    return { ...updated };
  }
}

@Injectable()
export class InMemoryDeviceRepository implements DeviceRepository {
  private readonly byId = new Map<string, Device>();

  async findByFingerprint(userId: string, fingerprint: string): Promise<Device | undefined> {
    return [...this.byId.values()].find(
      (d) => d.userId === userId && d.fingerprint === fingerprint,
    );
  }

  async findById(id: string): Promise<Device | undefined> {
    return this.byId.get(id);
  }

  async listByUser(userId: string): Promise<Device[]> {
    return [...this.byId.values()].filter((d) => d.userId === userId);
  }

  async create(device: Device): Promise<Device> {
    this.byId.set(device.id, { ...device });
    return { ...device };
  }

  async update(id: string, patch: Partial<Device>): Promise<Device> {
    const existing = this.byId.get(id);
    if (!existing) throw new Error(`Device ${id} not found`);
    const updated = { ...existing, ...patch };
    this.byId.set(id, updated);
    return { ...updated };
  }
}

@Injectable()
export class InMemorySessionRepository implements SessionRepository {
  private readonly byId = new Map<string, Session>();

  async create(session: Session): Promise<Session> {
    this.byId.set(session.id, { ...session });
    return { ...session };
  }

  async findByTokenHash(tokenHash: string): Promise<Session | undefined> {
    return [...this.byId.values()].find((s) => s.tokenHash === tokenHash);
  }

  async findById(id: string): Promise<Session | undefined> {
    return this.byId.get(id);
  }

  async listByUser(userId: string): Promise<Session[]> {
    return [...this.byId.values()].filter((s) => s.userId === userId);
  }

  async update(id: string, patch: Partial<Session>): Promise<Session> {
    const existing = this.byId.get(id);
    if (!existing) throw new Error(`Session ${id} not found`);
    const updated = { ...existing, ...patch };
    this.byId.set(id, updated);
    return { ...updated };
  }

  async revokeAllForUser(
    userId: string,
    revokedAt: string,
    exceptSessionId?: string,
  ): Promise<number> {
    let count = 0;
    for (const session of this.byId.values()) {
      if (session.userId === userId && !session.revokedAt && session.id !== exceptSessionId) {
        session.revokedAt = revokedAt;
        count += 1;
      }
    }
    return count;
  }
}
