import { Injectable } from '@nestjs/common';
import { $Enums, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { isoOrUndef } from '../../prisma/time';
import type { Notification } from '../entities';
import type { NotificationQuery, NotificationRepository } from '../repositories';

type NotificationRow = Prisma.NotificationGetPayload<Record<string, never>>;

@Injectable()
export class PrismaNotificationRepository implements NotificationRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findById(id: string): Promise<Notification | undefined> {
    const row = await this.prisma.notification.findUnique({ where: { id } });
    return row ? toEntity(row) : undefined;
  }

  async create(notification: Notification): Promise<Notification> {
    const row = await this.prisma.notification.create({
      data: {
        id: notification.id,
        userId: notification.userId,
        channel: notification.channel as $Enums.NotificationChannel,
        type: notification.type as $Enums.NotificationType,
        status: notification.status as $Enums.NotificationStatus,
        locale: notification.locale,
        recipient: notification.recipient,
        subject: notification.subject,
        body: notification.body,
        data: toJson(notification.data),
        relatedType: notification.relatedType,
        relatedId: notification.relatedId,
        error: notification.error,
        attempts: notification.attempts,
        sentAt: notification.sentAt ? new Date(notification.sentAt) : null,
        createdAt: new Date(notification.createdAt),
        updatedAt: new Date(notification.updatedAt),
      },
    });
    return toEntity(row);
  }

  async update(id: string, patch: Partial<Notification>): Promise<Notification> {
    const data: Prisma.NotificationUpdateInput = {};
    if (patch.status !== undefined) data.status = patch.status as $Enums.NotificationStatus;
    if (patch.subject !== undefined) data.subject = patch.subject;
    if (patch.body !== undefined) data.body = patch.body;
    if ('error' in patch) data.error = patch.error ?? null;
    if (patch.attempts !== undefined) data.attempts = patch.attempts;
    if ('sentAt' in patch) data.sentAt = patch.sentAt ? new Date(patch.sentAt) : null;
    const row = await this.prisma.notification.update({ where: { id }, data });
    return toEntity(row);
  }

  async listPending(limit: number): Promise<Notification[]> {
    const rows = await this.prisma.notification.findMany({
      where: { status: 'pending' },
      orderBy: { createdAt: 'asc' },
      take: limit,
    });
    return rows.map(toEntity);
  }

  async list(query?: NotificationQuery): Promise<Notification[]> {
    const rows = await this.prisma.notification.findMany({
      where: {
        userId: query?.userId,
        channel: query?.channel as $Enums.NotificationChannel | undefined,
        type: query?.type as $Enums.NotificationType | undefined,
        status: query?.status as $Enums.NotificationStatus | undefined,
      },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map(toEntity);
  }
}

function toJson(value: Record<string, unknown> | undefined): Prisma.InputJsonValue | undefined {
  return value === undefined ? undefined : (value as Prisma.InputJsonValue);
}

function toEntity(row: NotificationRow): Notification {
  return {
    id: row.id,
    userId: row.userId,
    channel: row.channel,
    type: row.type,
    status: row.status,
    locale: row.locale,
    recipient: row.recipient,
    subject: row.subject ?? undefined,
    body: row.body,
    data: (row.data as Record<string, unknown> | null) ?? undefined,
    relatedType: row.relatedType ?? undefined,
    relatedId: row.relatedId ?? undefined,
    error: row.error ?? undefined,
    attempts: row.attempts,
    sentAt: isoOrUndef(row.sentAt),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}
