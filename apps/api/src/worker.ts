import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { Logger } from '@nestjs/common';
import { AppModule } from './app.module';
import { NotificationService } from './notifications/notification.service';
import { WaitingListMatchingService } from './waiting-list/waiting-list-matching.service';

/**
 * QiBook background worker. Boots the application context (no HTTP server) and
 * periodically (1) sweeps expired waiting-list offers (spec §13, ADR-0015) and
 * (2) dispatches pending notifications (spec §26). A distributed job queue is
 * deferred; this single-instance loop is sufficient for the MVP. Set
 * `WORKER_RUN_ONCE=true` to run a single pass and exit (e.g. from cron).
 */
const DEFAULT_INTERVAL_MS = 60_000;
const DEFAULT_DISPATCH_INTERVAL_MS = 15_000;

function resolveIntervalMs(): number {
  const raw = Number(process.env.WAITING_LIST_SWEEP_INTERVAL_MS);
  return Number.isFinite(raw) && raw > 0 ? raw : DEFAULT_INTERVAL_MS;
}

function resolveDispatchIntervalMs(): number {
  const raw = Number(process.env.NOTIFICATION_DISPATCH_INTERVAL_MS);
  return Number.isFinite(raw) && raw > 0 ? raw : DEFAULT_DISPATCH_INTERVAL_MS;
}

async function bootstrap(): Promise<void> {
  const logger = new Logger('Worker');
  const app = await NestFactory.createApplicationContext(AppModule, { bufferLogs: false });
  app.enableShutdownHooks();
  const matching = app.get(WaitingListMatchingService);
  const notifications = app.get(NotificationService);

  const sweep = async (): Promise<void> => {
    try {
      const expired = await matching.expireStaleOffers();
      if (expired > 0) logger.log(`Expired ${expired} waiting-list offer(s)`);
    } catch (error) {
      logger.error('Waiting-list offer sweep failed', error as Error);
    }
  };

  const dispatch = async (): Promise<void> => {
    try {
      const sent = await notifications.dispatchPending();
      if (sent > 0) logger.log(`Dispatched ${sent} notification(s)`);
    } catch (error) {
      logger.error('Notification dispatch failed', error as Error);
    }
  };

  if (process.env.WORKER_RUN_ONCE === 'true') {
    await sweep();
    await dispatch();
    await app.close();
    return;
  }

  const intervalMs = resolveIntervalMs();
  const dispatchIntervalMs = resolveDispatchIntervalMs();
  logger.log(
    `Worker started; offer sweep every ${intervalMs}ms, notification dispatch every ${dispatchIntervalMs}ms`,
  );
  const sweepTimer = setInterval(() => void sweep(), intervalMs);
  const dispatchTimer = setInterval(() => void dispatch(), dispatchIntervalMs);
  sweepTimer.unref();
  dispatchTimer.unref();

  const shutdown = async (signal: string): Promise<void> => {
    logger.log(`Received ${signal}; shutting down worker`);
    clearInterval(sweepTimer);
    clearInterval(dispatchTimer);
    await app.close();
    process.exit(0);
  };
  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

void bootstrap();
