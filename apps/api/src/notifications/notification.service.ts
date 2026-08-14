import { Inject, Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { USER_REPOSITORY, type UserRepository } from '../auth/persistence/repositories';
import type { User } from '../auth/persistence/entities';
import { ConsentService } from '../profile/consent.service';
import type { ConsentType } from '../profile/entities';
import {
  NOTIFICATION_CHANNELS,
  type Notification,
  type NotificationChannelName,
  type NotificationType,
} from './entities';
import { NOTIFICATION_REPOSITORY, type NotificationRepository } from './repositories';
import {
  NOTIFICATION_CHANNELS_TOKEN,
  type NotificationChannel,
} from './channels/notification-channel';
import { renderTemplate, type TemplateContext } from './templates';

/** Consent required before delivering over each channel (ADR-0013). */
const CHANNEL_CONSENT: Record<NotificationChannelName, ConsentType> = {
  whatsapp: 'whatsapp_service',
  email: 'service_email',
  push: 'push',
};

export interface EnqueueNotificationInput {
  userId: string;
  type: NotificationType;
  context: TemplateContext;
  relatedType?: string;
  relatedId?: string;
}

/**
 * Notification orchestration (spec §26). Fans a domain event out to every
 * eligible channel, gating on the recipient's consent, and persists each
 * message to the outbox. Delivery is performed asynchronously by
 * {@link dispatchPending}, so a provider outage never blocks the caller and can
 * never affect an appointment (THREAT_MODEL §safety).
 */
@Injectable()
export class NotificationService {
  private readonly logger = new Logger(NotificationService.name);
  private readonly channelsByName: Map<NotificationChannelName, NotificationChannel>;

  constructor(
    @Inject(NOTIFICATION_REPOSITORY)
    private readonly notifications: NotificationRepository,
    @Inject(USER_REPOSITORY)
    private readonly users: UserRepository,
    private readonly consents: ConsentService,
    @Inject(NOTIFICATION_CHANNELS_TOKEN)
    channels: NotificationChannel[],
  ) {
    this.channelsByName = new Map(channels.map((c) => [c.channel, c]));
  }

  /** Create outbox rows for every channel the user can be reached on. */
  async enqueue(input: EnqueueNotificationInput): Promise<Notification[]> {
    const user = await this.users.findById(input.userId);
    if (!user) return [];

    const consents = await this.consents.getCurrent(input.userId);
    const granted = new Set(consents.filter((c) => c.status === 'granted').map((c) => c.type));
    const locale = user.language || 'he';
    const created: Notification[] = [];

    for (const channel of NOTIFICATION_CHANNELS) {
      const recipient = this.resolveRecipient(channel, user);
      if (!recipient) continue;

      const consented = granted.has(CHANNEL_CONSENT[channel]);
      const rendered = renderTemplate(input.type, locale, input.context);
      const now = new Date().toISOString();
      const notification: Notification = {
        id: randomUUID(),
        userId: input.userId,
        channel,
        type: input.type,
        status: consented ? 'pending' : 'skipped',
        locale,
        recipient,
        subject: rendered.subject,
        body: rendered.body,
        data: { ...input.context },
        relatedType: input.relatedType,
        relatedId: input.relatedId,
        error: consented ? undefined : 'consent_not_granted',
        attempts: 0,
        createdAt: now,
        updatedAt: now,
      };
      created.push(await this.notifications.create(notification));
    }
    return created;
  }

  /**
   * Deliver pending notifications. Invoked by the background worker. Failures
   * are recorded per message; this method never throws.
   */
  async dispatchPending(limit = 50): Promise<number> {
    const pending = await this.notifications.listPending(limit);
    let sent = 0;
    for (const notification of pending) {
      const channel = this.channelsByName.get(notification.channel);
      const now = new Date().toISOString();
      if (!channel) {
        await this.notifications.update(notification.id, {
          status: 'failed',
          attempts: notification.attempts + 1,
          error: 'no_channel',
          updatedAt: now,
        });
        continue;
      }
      try {
        await channel.send({
          recipient: notification.recipient,
          subject: notification.subject,
          body: notification.body,
          locale: notification.locale,
        });
        await this.notifications.update(notification.id, {
          status: 'sent',
          attempts: notification.attempts + 1,
          error: undefined,
          sentAt: now,
          updatedAt: now,
        });
        sent += 1;
      } catch (error) {
        this.logger.warn(
          `Delivery failed for notification ${notification.id} (${notification.channel})`,
        );
        await this.notifications.update(notification.id, {
          status: 'failed',
          attempts: notification.attempts + 1,
          error: error instanceof Error ? error.message : 'unknown_error',
          updatedAt: now,
        });
      }
    }
    return sent;
  }

  list(query?: Parameters<NotificationRepository['list']>[0]): Promise<Notification[]> {
    return this.notifications.list(query);
  }

  async getById(id: string): Promise<Notification | undefined> {
    return this.notifications.findById(id);
  }

  private resolveRecipient(channel: NotificationChannelName, user: User): string | undefined {
    switch (channel) {
      case 'whatsapp':
        return user.phone;
      case 'email':
        return user.email;
      case 'push':
        // Push delivery needs a device token store, which is future work.
        return undefined;
    }
  }
}
