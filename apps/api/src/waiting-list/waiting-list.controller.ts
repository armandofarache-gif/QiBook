import { Body, Controller, Delete, Get, HttpCode, Param, Post, Req } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { AuthenticatedRequest } from '../auth/guards/session-auth.guard';
import { JoinWaitingListDto } from './dto/waiting-list.dto';
import { WaitingListService } from './waiting-list.service';
import { WaitingOfferService } from './waiting-offer.service';

/**
 * Patient-facing waiting list (spec §13): join/leave the list and respond to
 * broadcast slot offers. All routes operate on the authenticated principal.
 */
@ApiTags('waiting-list')
@Controller('waiting-list')
export class WaitingListController {
  constructor(
    private readonly waitingList: WaitingListService,
    private readonly offers: WaitingOfferService,
  ) {}

  @Post()
  async join(@Body() dto: JoinWaitingListDto, @Req() req: AuthenticatedRequest) {
    return this.waitingList.join(this.userId(req), dto);
  }

  @Get()
  async listMine(@Req() req: AuthenticatedRequest) {
    return this.waitingList.listMine(this.userId(req));
  }

  @Delete(':id')
  async leave(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.waitingList.leave(this.userId(req), id);
  }

  @Get('offers')
  async listOffers(@Req() req: AuthenticatedRequest) {
    return this.offers.listMine(this.userId(req));
  }

  @Post('offers/:id/accept')
  @HttpCode(200)
  async acceptOffer(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.offers.accept(this.userId(req), id);
  }

  @Post('offers/:id/decline')
  @HttpCode(200)
  async declineOffer(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.offers.decline(this.userId(req), id);
  }

  private userId(req: AuthenticatedRequest): string {
    return req.user?.id ?? '';
  }
}
