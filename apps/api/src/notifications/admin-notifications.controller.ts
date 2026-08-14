import { Controller, Get, NotFoundException, Param, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Role } from '@qibook/shared-types';
import { Roles } from '../auth/rbac/roles.decorator';
import { AdminNotificationQueryDto } from './dto/notification.dto';
import { NotificationService } from './notification.service';

/** Administrative visibility into the notification outbox (spec §26). */
@ApiTags('admin-notifications')
@Roles(Role.Admin)
@Controller('admin/notifications')
export class AdminNotificationsController {
  constructor(private readonly notifications: NotificationService) {}

  @Get()
  async list(@Query() query: AdminNotificationQueryDto) {
    return this.notifications.list({
      userId: query.userId,
      channel: query.channel,
      type: query.type,
      status: query.status,
    });
  }

  @Get(':id')
  async getById(@Param('id') id: string) {
    const found = await this.notifications.getById(id);
    if (!found) throw new NotFoundException('Notification not found');
    return found;
  }
}
