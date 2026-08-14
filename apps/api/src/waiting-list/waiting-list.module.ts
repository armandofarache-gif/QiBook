import { Module } from '@nestjs/common';
import { AppointmentsModule } from '../appointments/appointments.module';
import { AuthModule } from '../auth/auth.module';
import { AdminWaitingListController } from './admin-waiting-list.controller';
import { WaitingListController } from './waiting-list.controller';
import { WaitingListMatchingService } from './waiting-list-matching.service';
import { WaitingListService } from './waiting-list.service';
import { WaitingOfferService } from './waiting-offer.service';

/**
 * Waiting list (spec §13). Patients register interest in a treatment/date/time;
 * when an appointment is cancelled the matching service broadcasts time-boxed
 * offers ("first to confirm wins"). Slot notifications arrive via the global
 * EventBus, keeping this module's dependency on AppointmentsModule one-directional.
 */
@Module({
  imports: [AppointmentsModule, AuthModule],
  controllers: [WaitingListController, AdminWaitingListController],
  providers: [WaitingListService, WaitingOfferService, WaitingListMatchingService],
  exports: [WaitingListMatchingService],
})
export class WaitingListModule {}
