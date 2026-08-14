import { Global, Injectable, Logger, Module } from '@nestjs/common';

export type DomainEventHandler<T> = (payload: T) => void | Promise<void>;

/**
 * Minimal in-process publish/subscribe bus. Decouples producers (e.g. an
 * appointment cancellation) from consumers (e.g. waiting-list matching) so
 * feature modules avoid circular dependencies. Delivery is fire-and-forget:
 * handler failures are logged and never propagate to the publisher.
 */
@Injectable()
export class EventBus {
  private readonly logger = new Logger(EventBus.name);
  private readonly handlers = new Map<string, DomainEventHandler<unknown>[]>();

  subscribe<T>(event: string, handler: DomainEventHandler<T>): void {
    const list = this.handlers.get(event) ?? [];
    list.push(handler as DomainEventHandler<unknown>);
    this.handlers.set(event, list);
  }

  publish<T>(event: string, payload: T): void {
    const list = this.handlers.get(event);
    if (!list) return;
    for (const handler of list) {
      void this.invoke(event, handler, payload);
    }
  }

  private async invoke<T>(
    event: string,
    handler: DomainEventHandler<unknown>,
    payload: T,
  ): Promise<void> {
    try {
      await handler(payload);
    } catch (error) {
      this.logger.error(`Handler for "${event}" failed`, error as Error);
    }
  }
}

@Global()
@Module({
  providers: [EventBus],
  exports: [EventBus],
})
export class EventsModule {}
