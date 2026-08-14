import type { NotificationChannelName } from '../entities';

/** A rendered message ready for delivery over a channel. */
export interface OutboundMessage {
  recipient: string;
  subject?: string;
  body: string;
  locale: string;
}

/**
 * Delivery port for a single channel (WhatsApp/email/push). Implementations
 * throw on failure; the dispatcher records the failure and never lets it affect
 * the underlying appointment (THREAT_MODEL §safety).
 */
export interface NotificationChannel {
  readonly channel: NotificationChannelName;
  send(message: OutboundMessage): Promise<void>;
}

/** DI token for the array of registered channel implementations. */
export const NOTIFICATION_CHANNELS_TOKEN = Symbol('NOTIFICATION_CHANNELS');
