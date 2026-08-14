import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { AuditAction, AuditLogService } from '../auth/audit/audit-log.service';
import { EventBus } from '../events/event-bus';
import {
  SLOT_FREED_EVENT,
  WAITING_LIST_OFFER_CREATED_EVENT,
  type SlotFreedEvent,
} from '../events/events';
import { OFFER_TTL_MINUTES } from './constants';
import type { FreedSlot, WaitingListOffer } from './entities';
import { matchesSlot } from './matcher';
import {
  WAITING_LIST_ENTRY_REPOSITORY,
  WAITING_LIST_OFFER_REPOSITORY,
  type WaitingListEntryRepository,
  type WaitingListOfferRepository,
} from './repositories';

/**
 * Reacts to freed appointment slots by broadcasting time-boxed offers to every
 * matching active waiting-list entry (spec §13, "first to confirm wins"). This
 * MVP offers only the exact vacated slot to same-treatment waiters; it does not
 * recompute full availability.
 */
@Injectable()
export class WaitingListMatchingService implements OnModuleInit {
  constructor(
    @Inject(WAITING_LIST_ENTRY_REPOSITORY)
    private readonly entries: WaitingListEntryRepository,
    @Inject(WAITING_LIST_OFFER_REPOSITORY)
    private readonly offers: WaitingListOfferRepository,
    private readonly events: EventBus,
    private readonly audit: AuditLogService,
  ) {}

  onModuleInit(): void {
    this.events.subscribe<SlotFreedEvent>(SLOT_FREED_EVENT, async (payload) => {
      await this.onSlotFreed(payload);
    });
  }

  /** Create pending offers for the freed slot, oldest waiters first. */
  async onSlotFreed(slot: FreedSlot): Promise<WaitingListOffer[]> {
    const candidates = await this.entries.list({
      treatmentTypeId: slot.treatmentTypeId,
      statuses: ['active'],
    });
    const matching = candidates.filter((entry) => matchesSlot(entry, slot));
    const now = Date.now();
    const expiresAt = new Date(now + OFFER_TTL_MINUTES * 60_000).toISOString();
    const created: WaitingListOffer[] = [];

    for (const entry of matching) {
      const offer: WaitingListOffer = {
        id: randomUUID(),
        entryId: entry.id,
        patientId: entry.patientId,
        practitionerId: slot.practitionerId,
        treatmentTypeId: slot.treatmentTypeId,
        startAt: slot.startAt,
        endAt: slot.endAt,
        status: 'pending',
        expiresAt,
        createdAt: new Date().toISOString(),
      };
      created.push(await this.offers.create(offer));
      this.audit.record({
        action: AuditAction.WaitingListOfferCreated,
        actorId: entry.patientId,
        entityType: 'waiting_list_offer',
        entityId: offer.id,
      });
      this.events.publish(WAITING_LIST_OFFER_CREATED_EVENT, {
        offerId: offer.id,
        patientId: offer.patientId,
        treatmentTypeId: offer.treatmentTypeId,
        startAt: offer.startAt,
        endAt: offer.endAt,
        timezone: slot.timezone,
        expiresAt: offer.expiresAt,
      });
    }

    return created;
  }

  /** Expire pending offers past their TTL. Invoked by the background worker. */
  async expireStaleOffers(now: string = new Date().toISOString()): Promise<number> {
    const stale = await this.offers.listExpired(now);
    for (const offer of stale) {
      await this.offers.update(offer.id, { status: 'expired', respondedAt: now });
      this.audit.record({
        action: AuditAction.WaitingListOfferExpired,
        actorId: offer.patientId,
        entityType: 'waiting_list_offer',
        entityId: offer.id,
      });
    }
    return stale.length;
  }
}
