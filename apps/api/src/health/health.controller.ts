import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../auth/rbac';
import { HealthService, type HealthStatus } from './health.service';

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'Overall health summary (liveness + readiness).' })
  @ApiOkResponse({ description: 'The service is healthy.' })
  getHealth(): HealthStatus {
    return this.healthService.getReadiness();
  }

  @Public()
  @Get('live')
  @ApiOperation({ summary: 'Liveness probe.' })
  @ApiOkResponse({ description: 'The process is running.' })
  getLive(): HealthStatus {
    return this.healthService.getLiveness();
  }

  @Public()
  @Get('ready')
  @ApiOperation({ summary: 'Readiness probe.' })
  @ApiOkResponse({ description: 'The service is ready to accept traffic.' })
  getReady(): HealthStatus {
    return this.healthService.getReadiness();
  }
}
