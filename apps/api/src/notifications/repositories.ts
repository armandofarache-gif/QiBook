import type {
  Notification,
  NotificationChannelName,
  NotificationStatus,
  NotificationType,
} from './entities';

export const NOTIFICATION_REPOSITORY = Symbol('NOTIFICATION_REPOSITORY');

export interface NotificationQuery {
  userId?: string;
  channel?: NotificationChannelName;
  type?: NotificationType;
  status?: NotificationStatus;
}

export interface NotificationRepository {
  findById(id: string): Promise<Notification | undefined>;
  create(notification: Notification): Promise<Notification>;
  update(id: string, patch: Partial<Notification>): Promise<Notification>;
  /** Pending notifications, oldest first, for the dispatcher (worker). */
  listPending(limit: number): Promise<Notification[]>;
  list(query?: NotificationQuery): Promise<Notification[]>;
}
