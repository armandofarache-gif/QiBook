import { Module } from '@nestjs/common';
import { ProfileModule } from '../profile/profile.module';
import { AdminNotificationsController } from './admin-notifications.controller';
import { LogNotificationChannel } from './channels/log.channel';
import {
  NOTIFICATION_CHANNELS_TOKEN,
  type NotificationChannel,
} from './channels/notification-channel';
import { NotificationDispatcher } from './notification-dispatcher.service';
import { NotificationService } from './notification.service';

/**
 * Notifications (spec §26): consent-gated transactional messaging. Channels are
 * placeholder log drivers today; real WhatsApp/FCM/APNs/email adapters replace
 * the {@link NOTIFICATION_CHANNELS_TOKEN} factory without touching callers.
 * Imports ProfileModule for consent checks (one-directional; no cycle).
 */
@Module({
  imports: [ProfileModule],
  controllers: [AdminNotificationsController],
  providers: [
    NotificationService,
    NotificationDispatcher,
    {
      provide: NOTIFICATION_CHANNELS_TOKEN,
      useFactory: (): NotificationChannel[] => [
        new LogNotificationChannel('whatsapp'),
        new LogNotificationChannel('email'),
        new LogNotificationChannel('push'),
      ],
    },
  ],
  exports: [NotificationService],
})
export class NotificationsModule {}
