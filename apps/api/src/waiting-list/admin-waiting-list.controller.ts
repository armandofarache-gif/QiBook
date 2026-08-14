import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Role } from '@qibook/shared-types';
import { Roles } from '../auth/rbac/roles.decorator';
import { AdminWaitingListQueryDto } from './dto/waiting-list.dto';
import { WaitingListService } from './waiting-list.service';

/** Administrative view of the active waiting list (spec §13). */
@ApiTags('admin-waiting-list')
@Roles(Role.Admin)
@Controller('admin/waiting-list')
export class AdminWaitingListController {
  constructor(private readonly waitingList: WaitingListService) {}

  @Get()
  async list(@Query() query: AdminWaitingListQueryDto) {
    return this.waitingList.adminList({ treatmentTypeId: query.treatmentTypeId });
  }
}
