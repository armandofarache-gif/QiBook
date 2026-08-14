import { Injectable } from '@nestjs/common';
import { $Enums, Prisma } from '@prisma/client';
import { Role } from '@qibook/shared-types';
import { PrismaService } from '../../prisma/prisma.service';
import { dateFromIso, dateFromMs, isoOrUndef, msOrUndef } from '../../prisma/time';
import type {
  AccountStatus,
  AdminCredential,
  Device,
  OtpChallenge,
  Session,
  User,
} from './entities';
import type {
  AdminCredentialRepository,
  DeviceRepository,
  OtpChallengeRepository,
  SessionRepository,
  UserRepository,
} from './repositories';

type UserRow = Prisma.UserGetPayload<{ include: { roles: true } }>;

function toUser(row: UserRow): User {
  return {
    id: row.id,
    phone: row.phone ?? '',
    email: row.email ?? undefined,
    firstName: row.firstName ?? undefined,
    lastName: row.lastName ?? undefined,
    language: row.language,
    roles: row.roles.map((r) => r.role as unknown as Role),
    status: row.status as AccountStatus,
    createdAt: row.createdAt.toISOString(),
    lastLoginAt: isoOrUndef(row.lastLoginAt),
    deletionRequestedAt: isoOrUndef(row.deletionRequestedAt),
    deletedAt: isoOrUndef(row.deletedAt),
  };
}

@Injectable()
export class PrismaUserRepository implements UserRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findById(id: string): Promise<User | undefined> {
    const row = await this.prisma.user.findUnique({ where: { id }, include: { roles: true } });
    return row ? toUser(row) : undefined;
  }

  async findByPhone(phone: string): Promise<User | undefined> {
    if (!phone) return undefined;
    const row = await this.prisma.user.findUnique({ where: { phone }, include: { roles: true } });
    return row ? toUser(row) : undefined;
  }

  async findByEmail(email: string): Promise<User | undefined> {
    const row = await this.prisma.user.findUnique({
      where: { email: email.toLowerCase() },
      include: { roles: true },
    });
    return row ? toUser(row) : undefined;
  }

  async listByRole(role: Role): Promise<User[]> {
    const rows = await this.prisma.user.findMany({
      where: { deletedAt: null, roles: { some: { role: role as unknown as $Enums.Role } } },
      include: { roles: true },
    });
    return rows.map(toUser);
  }

  async create(user: User): Promise<User> {
    const row = await this.prisma.user.create({
      data: {
        id: user.id,
        phone: user.phone || null,
        email: user.email ? user.email.toLowerCase() : null,
        firstName: user.firstName ?? null,
        lastName: user.lastName ?? null,
        language: user.language,
        status: user.status as $Enums.AccountStatus,
        createdAt: new Date(user.createdAt),
        lastLoginAt: dateFromIso(user.lastLoginAt),
        roles: { create: user.roles.map((role) => ({ role: role as unknown as $Enums.Role })) },
      },
      include: { roles: true },
    });
    return toUser(row);
  }

  async update(id: string, patch: Partial<User>): Promise<User> {
    const data: Prisma.UserUpdateInput = {};
    if ('email' in patch) data.email = patch.email ? patch.email.toLowerCase() : null;
    if ('phone' in patch) data.phone = patch.phone || null;
    if ('firstName' in patch) data.firstName = patch.firstName ?? null;
    if ('lastName' in patch) data.lastName = patch.lastName ?? null;
    if ('language' in patch && patch.language !== undefined) data.language = patch.language;
    if ('status' in patch && patch.status !== undefined) {
      data.status = patch.status as $Enums.AccountStatus;
    }
    if ('lastLoginAt' in patch) data.lastLoginAt = dateFromIso(patch.lastLoginAt);
    if ('deletionRequestedAt' in patch) {
      data.deletionRequestedAt = dateFromIso(patch.deletionRequestedAt);
    }
    if ('deletedAt' in patch) data.deletedAt = dateFromIso(patch.deletedAt);
    if (patch.roles) {
      data.roles = {
        deleteMany: {},
        create: patch.roles.map((role) => ({ role: role as unknown as $Enums.Role })),
      };
    }
    const row = await this.prisma.user.update({
      where: { id },
      data,
      include: { roles: true },
    });
    return toUser(row);
  }
}

@Injectable()
export class PrismaOtpChallengeRepository implements OtpChallengeRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(challenge: OtpChallenge): Promise<OtpChallenge> {
    const row = await this.prisma.otpChallenge.create({
      data: {
        id: challenge.id,
        phone: challenge.phone,
        codeHash: challenge.codeHash,
        expiresAt: new Date(challenge.expiresAt),
        attempts: challenge.attempts,
        maxAttempts: challenge.maxAttempts,
        consumedAt: dateFromMs(challenge.consumedAt),
        createdAt: new Date(challenge.createdAt),
      },
    });
    return this.toEntity(row);
  }

  async findActiveByPhone(phone: string, now: number): Promise<OtpChallenge | undefined> {
    const row = await this.prisma.otpChallenge.findFirst({
      where: { phone, consumedAt: null, expiresAt: { gt: new Date(now) } },
      orderBy: { createdAt: 'desc' },
    });
    return row ? this.toEntity(row) : undefined;
  }

  async update(id: string, patch: Partial<OtpChallenge>): Promise<OtpChallenge> {
    const data: Prisma.OtpChallengeUpdateInput = {};
    if ('attempts' in patch && patch.attempts !== undefined) data.attempts = patch.attempts;
    if ('consumedAt' in patch) data.consumedAt = dateFromMs(patch.consumedAt);
    const row = await this.prisma.otpChallenge.update({ where: { id }, data });
    return this.toEntity(row);
  }

  private toEntity(row: {
    id: string;
    phone: string;
    codeHash: string;
    expiresAt: Date;
    attempts: number;
    maxAttempts: number;
    consumedAt: Date | null;
    createdAt: Date;
  }): OtpChallenge {
    return {
      id: row.id,
      phone: row.phone,
      codeHash: row.codeHash,
      expiresAt: row.expiresAt.getTime(),
      attempts: row.attempts,
      maxAttempts: row.maxAttempts,
      consumedAt: msOrUndef(row.consumedAt),
      createdAt: row.createdAt.getTime(),
    };
  }
}

@Injectable()
export class PrismaAdminCredentialRepository implements AdminCredentialRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findByUserId(userId: string): Promise<AdminCredential | undefined> {
    const row = await this.prisma.adminCredential.findUnique({ where: { userId } });
    return row ? this.toEntity(row) : undefined;
  }

  async upsert(credential: AdminCredential): Promise<AdminCredential> {
    const row = await this.prisma.adminCredential.upsert({
      where: { userId: credential.userId },
      create: {
        userId: credential.userId,
        passwordHash: credential.passwordHash,
        mfaSecret: credential.mfaSecret ?? null,
        mfaEnabledAt: dateFromIso(credential.mfaEnabledAt),
        failedAttempts: credential.failedAttempts,
        lockedUntil: dateFromMs(credential.lockedUntil),
      },
      update: {
        passwordHash: credential.passwordHash,
        mfaSecret: credential.mfaSecret ?? null,
        mfaEnabledAt: dateFromIso(credential.mfaEnabledAt),
        failedAttempts: credential.failedAttempts,
        lockedUntil: dateFromMs(credential.lockedUntil),
      },
    });
    return this.toEntity(row);
  }

  async update(userId: string, patch: Partial<AdminCredential>): Promise<AdminCredential> {
    const data: Prisma.AdminCredentialUpdateInput = {};
    if ('passwordHash' in patch && patch.passwordHash !== undefined) {
      data.passwordHash = patch.passwordHash;
    }
    if ('mfaSecret' in patch) data.mfaSecret = patch.mfaSecret ?? null;
    if ('mfaEnabledAt' in patch) data.mfaEnabledAt = dateFromIso(patch.mfaEnabledAt);
    if ('failedAttempts' in patch && patch.failedAttempts !== undefined) {
      data.failedAttempts = patch.failedAttempts;
    }
    if ('lockedUntil' in patch) data.lockedUntil = dateFromMs(patch.lockedUntil);
    const row = await this.prisma.adminCredential.update({ where: { userId }, data });
    return this.toEntity(row);
  }

  private toEntity(row: {
    userId: string;
    passwordHash: string;
    mfaSecret: string | null;
    mfaEnabledAt: Date | null;
    failedAttempts: number;
    lockedUntil: Date | null;
  }): AdminCredential {
    return {
      userId: row.userId,
      passwordHash: row.passwordHash,
      mfaSecret: row.mfaSecret ?? undefined,
      mfaEnabledAt: isoOrUndef(row.mfaEnabledAt),
      failedAttempts: row.failedAttempts,
      lockedUntil: msOrUndef(row.lockedUntil),
    };
  }
}

@Injectable()
export class PrismaDeviceRepository implements DeviceRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findByFingerprint(userId: string, fingerprint: string): Promise<Device | undefined> {
    const row = await this.prisma.device.findUnique({
      where: { userId_fingerprint: { userId, fingerprint } },
    });
    return row ? this.toEntity(row) : undefined;
  }

  async findById(id: string): Promise<Device | undefined> {
    const row = await this.prisma.device.findUnique({ where: { id } });
    return row ? this.toEntity(row) : undefined;
  }

  async listByUser(userId: string): Promise<Device[]> {
    const rows = await this.prisma.device.findMany({ where: { userId } });
    return rows.map((r) => this.toEntity(r));
  }

  async create(device: Device): Promise<Device> {
    const row = await this.prisma.device.create({
      data: {
        id: device.id,
        userId: device.userId,
        fingerprint: device.fingerprint,
        label: device.label,
        userAgent: device.userAgent ?? null,
        firstSeenAt: new Date(device.firstSeenAt),
        lastSeenAt: new Date(device.lastSeenAt),
        revokedAt: dateFromIso(device.revokedAt),
      },
    });
    return this.toEntity(row);
  }

  async update(id: string, patch: Partial<Device>): Promise<Device> {
    const data: Prisma.DeviceUpdateInput = {};
    if ('label' in patch && patch.label !== undefined) data.label = patch.label;
    if ('lastSeenAt' in patch && patch.lastSeenAt !== undefined) {
      data.lastSeenAt = new Date(patch.lastSeenAt);
    }
    if ('revokedAt' in patch) data.revokedAt = dateFromIso(patch.revokedAt);
    const row = await this.prisma.device.update({ where: { id }, data });
    return this.toEntity(row);
  }

  private toEntity(row: {
    id: string;
    userId: string;
    fingerprint: string;
    label: string;
    userAgent: string | null;
    firstSeenAt: Date;
    lastSeenAt: Date;
    revokedAt: Date | null;
  }): Device {
    return {
      id: row.id,
      userId: row.userId,
      fingerprint: row.fingerprint,
      label: row.label,
      userAgent: row.userAgent ?? undefined,
      firstSeenAt: row.firstSeenAt.toISOString(),
      lastSeenAt: row.lastSeenAt.toISOString(),
      revokedAt: isoOrUndef(row.revokedAt),
    };
  }
}

@Injectable()
export class PrismaSessionRepository implements SessionRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(session: Session): Promise<Session> {
    const row = await this.prisma.session.create({
      data: {
        id: session.id,
        userId: session.userId,
        deviceId: session.deviceId,
        tokenHash: session.tokenHash,
        createdAt: new Date(session.createdAt),
        lastSeenAt: new Date(session.lastSeenAt),
        expiresAt: new Date(session.expiresAt),
        revokedAt: dateFromIso(session.revokedAt),
        mfaSatisfied: session.mfaSatisfied,
      },
    });
    return this.toEntity(row);
  }

  async findByTokenHash(tokenHash: string): Promise<Session | undefined> {
    const row = await this.prisma.session.findUnique({ where: { tokenHash } });
    return row ? this.toEntity(row) : undefined;
  }

  async findById(id: string): Promise<Session | undefined> {
    const row = await this.prisma.session.findUnique({ where: { id } });
    return row ? this.toEntity(row) : undefined;
  }

  async listByUser(userId: string): Promise<Session[]> {
    const rows = await this.prisma.session.findMany({ where: { userId } });
    return rows.map((r) => this.toEntity(r));
  }

  async update(id: string, patch: Partial<Session>): Promise<Session> {
    const data: Prisma.SessionUpdateInput = {};
    if ('lastSeenAt' in patch && patch.lastSeenAt !== undefined) {
      data.lastSeenAt = new Date(patch.lastSeenAt);
    }
    if ('revokedAt' in patch) data.revokedAt = dateFromIso(patch.revokedAt);
    if ('mfaSatisfied' in patch && patch.mfaSatisfied !== undefined) {
      data.mfaSatisfied = patch.mfaSatisfied;
    }
    const row = await this.prisma.session.update({ where: { id }, data });
    return this.toEntity(row);
  }

  async revokeAllForUser(
    userId: string,
    revokedAt: string,
    exceptSessionId?: string,
  ): Promise<number> {
    const result = await this.prisma.session.updateMany({
      where: {
        userId,
        revokedAt: null,
        ...(exceptSessionId ? { id: { not: exceptSessionId } } : {}),
      },
      data: { revokedAt: new Date(revokedAt) },
    });
    return result.count;
  }

  private toEntity(row: {
    id: string;
    userId: string;
    deviceId: string;
    tokenHash: string;
    createdAt: Date;
    lastSeenAt: Date;
    expiresAt: Date;
    revokedAt: Date | null;
    mfaSatisfied: boolean;
  }): Session {
    return {
      id: row.id,
      userId: row.userId,
      deviceId: row.deviceId,
      tokenHash: row.tokenHash,
      createdAt: row.createdAt.toISOString(),
      lastSeenAt: row.lastSeenAt.toISOString(),
      expiresAt: row.expiresAt.getTime(),
      revokedAt: isoOrUndef(row.revokedAt),
      mfaSatisfied: row.mfaSatisfied,
    };
  }
}
