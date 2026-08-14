/** Domain event names + payloads carried on the {@link EventBus}. */

export const SLOT_FREED_EVENT = 'appointment.slot_freed';

/** Emitted when an active appointment is cancelled, freeing its slot. */
export interface SlotFreedEvent {
  practitionerId: string;
  treatmentTypeId: string;
  startAt: string;
  endAt: string;
  timezone: string;
}

export const APPOINTMENT_BOOKED_EVENT = 'appointment.booked';
export const APPOINTMENT_CANCELLED_EVENT = 'appointment.cancelled';
export const APPOINTMENT_RESCHEDULED_EVENT = 'appointment.rescheduled';

/** Lifecycle event carrying enough context to notify the patient. */
export interface AppointmentLifecycleEvent {
  appointmentId: string;
  patientId: string;
  practitionerId: string;
  treatmentTypeId: string;
  startAt: string;
  endAt: string;
  timezone: string;
  /** Present on reschedule: the previous start time. */
  previousStartAt?: string;
}

export const WAITING_LIST_OFFER_CREATED_EVENT = 'waiting_list.offer_created';

/** Emitted when a time-boxed slot offer is created for a waiting patient. */
export interface WaitingListOfferCreatedEvent {
  offerId: string;
  patientId: string;
  treatmentTypeId: string;
  startAt: string;
  endAt: string;
  timezone: string;
  expiresAt: string;
}
