/**
 * Notification domain entities (spec §26). Notifications are an append-only
 * outbox of transactional messages delivered over external channels. Hebrew
 * ("he") is the primary locale for this clinic app.
 */

export const NOTIFICATION_CHANNELS = ['whatsapp', 'email', 'push'] as const;

export type NotificationChannelName = (typeof NOTIFICATION_CHANNELS)[number];

export const NOTIFICATION_TYPES = [
  'appointment_confirmation',
  'appointment_cancelled',
  'appointment_rescheduled',
  'waiting_list_offer',
] as const;

export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export type NotificationStatus = 'pending' | 'sent' | 'failed' | 'skipped';

export interface Notification {
  id: string;
  userId: string;
  channel: NotificationChannelName;
  type: NotificationType;
  status: NotificationStatus;
  locale: string;
  recipient: string;
  subject?: string;
  body: string;
  /** Structured context captured at enqueue time (for auditing/re-render). */
  data?: Record<string, unknown>;
  relatedType?: string;
  relatedId?: string;
  error?: string;
  attempts: number;
  sentAt?: string;
  createdAt: string;
  updatedAt: string;
}
