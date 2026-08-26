import { Controller, Get, Inject, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Role } from '@qibook/shared-types';
import { Roles } from '../rbac';
import { USER_REPOSITORY, type UserRepository } from '../persistence/repositories';
import { AuditLogService } from './audit-log.service';

/** Admin-facing projection of an audit record with a resolved actor name. */
interface AuditLogView {
  id: string;
  timestamp: string;
  action: string;
  actorId?: string;
  actorName?: string;
  entityType?: string;
  entityId?: string;
  metadata?: Record<string, string | number | boolean>;
}

/** Read-only administrative view of the append-only audit log (spec §5). */
@ApiTags('admin-audit')
@Roles(Role.Admin)
@Controller('admin/audit-logs')
export class AdminAuditController {
  constructor(
    private readonly audit: AuditLogService,
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
  ) {}

  @Get()
  async list(@Query('limit') limit?: string): Promise<AuditLogView[]> {
    const max = Math.min(Math.max(Number(limit) || 100, 1), 500);
    const records = [...this.audit.list()]
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
      .slice(0, max);

    const actorIds = [...new Set(records.map((r) => r.actorId).filter((id): id is string => !!id))];
    const names = new Map<string, string>();
    await Promise.all(
      actorIds.map(async (id) => {
        const user = await this.users.findById(id);
        if (!user) return;
        const name = [user.firstName, user.lastName].filter(Boolean).join(' ').trim();
        if (name) names.set(id, name);
      }),
    );

    return records.map((r) => ({
      id: r.id,
      timestamp: r.timestamp,
      action: r.action,
      actorId: r.actorId,
      actorName: r.actorId ? names.get(r.actorId) : undefined,
      entityType: r.entityType,
      entityId: r.entityId,
      metadata: r.metadata,
    }));
  }
}
