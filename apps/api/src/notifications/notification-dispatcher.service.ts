import { Injectable, OnModuleInit } from '@nestjs/common';
import { EventBus } from '../events/event-bus';
import {
  APPOINTMENT_BOOKED_EVENT,
  APPOINTMENT_CANCELLED_EVENT,
  APPOINTMENT_RESCHEDULED_EVENT,
  WAITING_LIST_OFFER_CREATED_EVENT,
  type AppointmentLifecycleEvent,
  type WaitingListOfferCreatedEvent,
} from '../events/events';
import { NotificationService } from './notification.service';

/**
 * Translates domain events into notifications (spec §26). Subscribing here keeps
 * the appointment and waiting-list engines decoupled from delivery concerns; the
 * event bus is the only edge, so a messaging failure can never affect them.
 */
@Injectable()
export class NotificationDispatcher implements OnModuleInit {
  constructor(
    private readonly events: EventBus,
    private readonly notifications: NotificationService,
  ) {}

  onModuleInit(): void {
    this.events.subscribe<AppointmentLifecycleEvent>(APPOINTMENT_BOOKED_EVENT, (e) =>
      this.enqueueAppointment('appointment_confirmation', e),
    );
    this.events.subscribe<AppointmentLifecycleEvent>(APPOINTMENT_CANCELLED_EVENT, (e) =>
      this.enqueueAppointment('appointment_cancelled', e),
    );
    this.events.subscribe<AppointmentLifecycleEvent>(APPOINTMENT_RESCHEDULED_EVENT, (e) =>
      this.enqueueAppointment('appointment_rescheduled', e),
    );
    this.events.subscribe<WaitingListOfferCreatedEvent>(WAITING_LIST_OFFER_CREATED_EVENT, (e) =>
      this.enqueueOffer(e),
    );
  }

  private async enqueueAppointment(
    type: 'appointment_confirmation' | 'appointment_cancelled' | 'appointment_rescheduled',
    event: AppointmentLifecycleEvent,
  ): Promise<void> {
    await this.notifications.enqueue({
      userId: event.patientId,
      type,
      context: {
        startAt: event.startAt,
        endAt: event.endAt,
        previousStartAt: event.previousStartAt,
        timezone: event.timezone,
      },
      relatedType: 'appointment',
      relatedId: event.appointmentId,
    });
  }

  private async enqueueOffer(event: WaitingListOfferCreatedEvent): Promise<void> {
    await this.notifications.enqueue({
      userId: event.patientId,
      type: 'waiting_list_offer',
      context: {
        startAt: event.startAt,
        endAt: event.endAt,
        timezone: event.timezone,
        expiresAt: event.expiresAt,
      },
      relatedType: 'waiting_list_offer',
      relatedId: event.offerId,
    });
  }
}
