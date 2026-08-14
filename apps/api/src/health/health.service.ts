import { Injectable } from '@nestjs/common';

/** Result of a health check for a single component. */
export interface HealthComponent {
  status: 'ok';
}

/** Overall health payload. */
export interface HealthStatus {
  status: 'ok';
  service: string;
  version: string;
  timestamp: string;
  uptimeSeconds: number;
}

/**
 * Provides liveness/readiness information for the API.
 *
 * Phase 1 reports process liveness only. Dependency checks (PostgreSQL, Redis)
 * are added when those integrations land in later phases.
 */
@Injectable()
export class HealthService {
  private readonly startedAt = Date.now();

  getLiveness(): HealthStatus {
    return {
      status: 'ok',
      service: 'qibook-api',
      version: process.env.npm_package_version ?? '0.1.0',
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor((Date.now() - this.startedAt) / 1000),
    };
  }

  getReadiness(): HealthStatus {
    // In later phases this will verify database and Redis connectivity.
    return this.getLiveness();
  }
}
