import type { WaitingListEntry, WaitingListOffer } from './entities';

/**
 * Waiting-list repository ports + DI tokens (ADR-0011). In-memory adapters back
 * tests; Prisma adapters back runtime.
 */
export const WAITING_LIST_ENTRY_REPOSITORY = Symbol('WAITING_LIST_ENTRY_REPOSITORY');
export const WAITING_LIST_OFFER_REPOSITORY = Symbol('WAITING_LIST_OFFER_REPOSITORY');

export interface WaitingListEntryQuery {
  patientId?: string;
  treatmentTypeId?: string;
  practitionerId?: string;
  statuses?: WaitingListEntry['status'][];
}

export interface WaitingListEntryRepository {
  findById(id: string): Promise<WaitingListEntry | undefined>;
  create(entry: WaitingListEntry): Promise<WaitingListEntry>;
  update(id: string, patch: Partial<WaitingListEntry>): Promise<WaitingListEntry>;
  list(query?: WaitingListEntryQuery): Promise<WaitingListEntry[]>;
}

export interface WaitingListOfferRepository {
  findById(id: string): Promise<WaitingListOffer | undefined>;
  create(offer: WaitingListOffer): Promise<WaitingListOffer>;
  update(id: string, patch: Partial<WaitingListOffer>): Promise<WaitingListOffer>;
  listByPatient(
    patientId: string,
    statuses?: WaitingListOffer['status'][],
  ): Promise<WaitingListOffer[]>;
  /** Pending offers whose `expiresAt` is at or before `now` (ISO). */
  listExpired(now: string): Promise<WaitingListOffer[]>;
  /** Pending offers for the same practitioner and start instant. */
  listPendingForSlot(practitionerId: string, startAt: string): Promise<WaitingListOffer[]>;
}
