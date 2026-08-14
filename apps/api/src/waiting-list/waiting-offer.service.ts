import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuditAction, AuditLogService } from '../auth/audit/audit-log.service';
import { AppointmentsService } from '../appointments/appointments.service';
import type { WaitingListOffer } from './entities';
import {
  WAITING_LIST_ENTRY_REPOSITORY,
  WAITING_LIST_OFFER_REPOSITORY,
  type WaitingListEntryRepository,
  type WaitingListOfferRepository,
} from './repositories';

export interface AcceptOfferResult {
  offer: WaitingListOffer;
  appointmentId: string;
}

/**
 * Patient responses to broadcast waiting-list offers (spec §13). Accepting books
 * the appointment and settles sibling offers for the same slot ("first to
 * confirm wins"); declining releases the patient's claim.
 */
@Injectable()
export class WaitingOfferService {
  constructor(
    @Inject(WAITING_LIST_OFFER_REPOSITORY)
    private readonly offers: WaitingListOfferRepository,
    @Inject(WAITING_LIST_ENTRY_REPOSITORY)
    private readonly entries: WaitingListEntryRepository,
    private readonly appointments: AppointmentsService,
    private readonly audit: AuditLogService,
  ) {}

  async listMine(patientId: string): Promise<WaitingListOffer[]> {
    return this.offers.listByPatient(patientId, ['pending']);
  }

  async accept(patientId: string, offerId: string): Promise<AcceptOfferResult> {
    const offer = await this.requirePendingOwned(patientId, offerId);
    const now = new Date().toISOString();
    if (offer.expiresAt <= now) {
      await this.offers.update(offer.id, { status: 'expired', respondedAt: now });
      throw new ConflictException('Offer has expired');
    }

    let appointmentId: string;
    try {
      const appointment = await this.appointments.book(
        {
          patientId,
          practitionerId: offer.practitionerId,
          treatmentTypeId: offer.treatmentTypeId,
          startAt: offer.startAt,
          source: 'waiting_list',
        },
        { userId: patientId, isAdmin: false },
      );
      appointmentId = appointment.id;
    } catch (error) {
      if (error instanceof ConflictException) {
        await this.offers.update(offer.id, { status: 'expired', respondedAt: now });
      }
      throw error;
    }

    const accepted = await this.offers.update(offer.id, {
      status: 'accepted',
      respondedAt: now,
      appointmentId,
    });
    await this.entries.update(offer.entryId, { status: 'fulfilled', fulfilledAt: now });
    await this.settleSiblings(offer, now);

    this.audit.record({
      action: AuditAction.WaitingListOfferAccepted,
      actorId: patientId,
      entityType: 'waiting_list_offer',
      entityId: offer.id,
    });
    return { offer: accepted, appointmentId };
  }

  async decline(patientId: string, offerId: string): Promise<WaitingListOffer> {
    const offer = await this.requirePendingOwned(patientId, offerId);
    const now = new Date().toISOString();
    const declined = await this.offers.update(offer.id, {
      status: 'declined',
      respondedAt: now,
    });
    this.audit.record({
      action: AuditAction.WaitingListOfferDeclined,
      actorId: patientId,
      entityType: 'waiting_list_offer',
      entityId: offer.id,
    });
    return declined;
  }

  /** Expire other pending offers for the slot once one patient books it. */
  private async settleSiblings(winner: WaitingListOffer, now: string): Promise<void> {
    const siblings = await this.offers.listPendingForSlot(winner.practitionerId, winner.startAt);
    for (const sibling of siblings) {
      if (sibling.id === winner.id) continue;
      await this.offers.update(sibling.id, { status: 'expired', respondedAt: now });
      this.audit.record({
        action: AuditAction.WaitingListOfferExpired,
        actorId: sibling.patientId,
        entityType: 'waiting_list_offer',
        entityId: sibling.id,
      });
    }
  }

  private async requirePendingOwned(patientId: string, offerId: string): Promise<WaitingListOffer> {
    const offer = await this.offers.findById(offerId);
    if (!offer) throw new NotFoundException('Offer not found');
    if (offer.patientId !== patientId) {
      throw new ForbiddenException('Not your offer');
    }
    if (offer.status !== 'pending') {
      throw new ConflictException('Offer is no longer pending');
    }
    return offer;
  }
}
