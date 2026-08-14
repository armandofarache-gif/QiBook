import { Injectable, Logger } from '@nestjs/common';
import { maskPhone } from '../crypto';

/**
 * Port for delivering a one-time code to a patient. A real SMS/WhatsApp
 * provider is wired in Phase 7 (Notifications). The code is passed only to the
 * sender and must never be logged or audited.
 */
export const OTP_SENDER = Symbol('OTP_SENDER');

export interface OtpSender {
  send(phone: string, code: string): Promise<void>;
}

/**
 * Development-only sender. Prints a masked phone and, gated strictly to
 * non-production, the code to the server console so the flow can be tested
 * locally. Never used in production (where a provider sender is required).
 */
@Injectable()
export class ConsoleOtpSender implements OtpSender {
  private readonly logger = new Logger('OtpSender');

  async send(phone: string, code: string): Promise<void> {
    // DEV ONLY: enables local end-to-end testing without a real provider.
    // This branch is unreachable in production (see AuthModule provider wiring).
    this.logger.warn(`[DEV] OTP for ${maskPhone(phone)} is ${code} — do not use in production`);
  }
}

/**
 * Production placeholder that refuses to silently succeed without a configured
 * provider, preventing a false sense of delivery. Replaced in Phase 7.
 */
@Injectable()
export class UnconfiguredOtpSender implements OtpSender {
  async send(_phone: string, _code: string): Promise<void> {
    throw new Error(
      'No OTP provider configured. Configure a provider (Phase 7) before production.',
    );
  }
}
