/**
 * Waiting-list domain entities (spec §13). Instant timestamps are ISO-8601 UTC
 * strings; `dateFrom`/`dateTo` are calendar-only "YYYY-MM-DD" strings.
 */

export type WaitingListStatus = 'active' | 'fulfilled' | 'cancelled';

export type WaitingOfferStatus = 'pending' | 'accepted' | 'declined' | 'expired';

/** A preferred time-of-day window, "HH:mm" wall-clock in the clinic timezone. */
export interface TimeRange {
  start: string;
  end: string;
}

export interface WaitingListEntry {
  id: string;
  patientId: string;
  treatmentTypeId: string;
  /** null = any practitioner. */
  practitionerId?: string;
  dateFrom: string;
  dateTo: string;
  /** Preferred days (0 = Sunday .. 6 = Saturday); empty = any day. */
  daysOfWeek: number[];
  /** Preferred time windows; empty = any time. */
  timeRanges: TimeRange[];
  status: WaitingListStatus;
  createdAt: string;
  updatedAt: string;
  fulfilledAt?: string;
  cancelledAt?: string;
}

export interface WaitingListOffer {
  id: string;
  entryId: string;
  patientId: string;
  practitionerId: string;
  treatmentTypeId: string;
  startAt: string;
  endAt: string;
  status: WaitingOfferStatus;
  expiresAt: string;
  createdAt: string;
  respondedAt?: string;
  appointmentId?: string;
}

/** A freed slot advertised to the waiting list. */
export interface FreedSlot {
  practitionerId: string;
  treatmentTypeId: string;
  startAt: string;
  endAt: string;
  timezone: string;
}
