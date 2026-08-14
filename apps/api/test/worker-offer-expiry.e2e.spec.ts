import { Test, type TestingModule } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import { AppModule } from '../src/app.module';
import { WaitingListMatchingService } from '../src/waiting-list/waiting-list-matching.service';
import {
  WAITING_LIST_OFFER_REPOSITORY,
  type WaitingListOfferRepository,
} from '../src/waiting-list/repositories';
import type { WaitingListOffer } from '../src/waiting-list/entities';

/**
 * Proves the background worker's wiring: resolving WaitingListMatchingService
 * from the full AppModule context and sweeping expired offers (spec §13).
 */
describe('Worker offer expiry (integration)', () => {
  let context: TestingModule;
  let matching: WaitingListMatchingService;
  let offers: WaitingListOfferRepository;

  beforeAll(async () => {
    context = await Test.createTestingModule({ imports: [AppModule] }).compile();
    await context.init();
    matching = context.get(WaitingListMatchingService);
    offers = context.get<WaitingListOfferRepository>(WAITING_LIST_OFFER_REPOSITORY);
  });

  afterAll(async () => {
    await context.close();
  });

  const pendingOffer = (expiresAt: string): WaitingListOffer => {
    const now = new Date().toISOString();
    return {
      id: randomUUID(),
      entryId: randomUUID(),
      patientId: randomUUID(),
      practitionerId: 'pr1',
      treatmentTypeId: 't1',
      startAt: '2026-08-20T06:00:00.000Z',
      endAt: '2026-08-20T07:00:00.000Z',
      status: 'pending',
      expiresAt,
      createdAt: now,
    };
  };

  it('expires past-due offers and leaves fresh ones pending', async () => {
    const stale = await offers.create(pendingOffer(new Date(Date.now() - 60_000).toISOString()));
    const fresh = await offers.create(pendingOffer(new Date(Date.now() + 3_600_000).toISOString()));

    const expiredCount = await matching.expireStaleOffers();
    expect(expiredCount).toBeGreaterThanOrEqual(1);

    expect((await offers.findById(stale.id))?.status).toBe('expired');
    expect((await offers.findById(fresh.id))?.status).toBe('pending');
  });
});
