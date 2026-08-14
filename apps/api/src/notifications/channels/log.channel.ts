import { Logger } from '@nestjs/common';
import type { NotificationChannelName } from '../entities';
import type { NotificationChannel, OutboundMessage } from './notification-channel';

/**
 * Placeholder delivery channel that logs the message instead of calling an
 * external provider. Real WhatsApp/FCM/APNs/email adapters replace these
 * instances in {@link NotificationsModule} without touching callers.
 */
export class LogNotificationChannel implements NotificationChannel {
  private readonly logger: Logger;

  constructor(public readonly channel: NotificationChannelName) {
    this.logger = new Logger(`Notification:${channel}`);
  }

  async send(message: OutboundMessage): Promise<void> {
    this.logger.log(`[${this.channel}] -> ${message.recipient} (${message.locale})`);
  }
}
