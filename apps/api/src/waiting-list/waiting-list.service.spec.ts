import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { AuditLogService } from '../auth/audit/audit-log.service';
import type { AppointmentsService } from '../appointments/appointments.service';
import type { PractitionerRepository, TreatmentTypeRepository } from '../clinic/repositories';
import { EventBus } from '../events/event-bus';
import {
  InMemoryWaitingListEntryRepository,
  InMemoryWaitingListOfferRepository,
} from './persistence/in-memory.repositories';
import type { FreedSlot } from './entities';
import { WaitingListMatchingService } from './waiting-list-matching.service';
import { WaitingListService } from './waiting-list.service';
import { WaitingOfferService } from './waiting-offer.service';

const TZ = 'Asia/Jerusalem';

const treatmentTypes = {
  async findById(id: string) {
    return id === 't1' ? ({ id, active: true } as never) : undefined;
  },
} as unknown as TreatmentTypeRepository;

const practitioners = {
  async findById(id: string) {
    return id === 'pr1' ? ({ id, active: true } as never) : undefined;
  },
} as unknown as PractitionerRepository;

function freed(overrides: Partial<FreedSlot> = {}): FreedSlot {
  return {
    practitionerId: 'pr1',
    treatmentTypeId: 't1',
    startAt: '2026-08-10T06:00:00.000Z',
    endAt: '2026-08-10T07:00:00.000Z',
    timezone: TZ,
    ...overrides,
  };
}

describe('Waiting list services', () => {
  let entries: InMemoryWaitingListEntryRepository;
  let offers: InMemoryWaitingListOfferRepository;
  let audit: AuditLogService;
  let events: EventBus;
  let waitingList: WaitingListService;
  let matching: WaitingListMatchingService;

  beforeEach(() => {
    entries = new InMemoryWaitingListEntryRepository();
    offers = new InMemoryWaitingListOfferRepository();
    audit = new AuditLogService();
    events = new EventBus();
    waitingList = new WaitingListService(entries, treatmentTypes, practitioners, audit);
    matching = new WaitingListMatchingService(entries, offers, events, audit);
  });

  it('joins with validation and lists own entries', async () => {
    const created = await waitingList.join('p1', {
      treatmentTypeId: 't1',
      dateFrom: '2026-08-01',
      dateTo: '2026-08-31',
    });
    expect(created.status).toBe('active');
    const mine = await waitingList.listMine('p1');
    expect(mine).toHaveLength(1);
  });

  it('rejects an unknown treatment', async () => {
    await expect(
      waitingList.join('p1', {
        treatmentTypeId: 'nope',
        dateFrom: '2026-08-01',
        dateTo: '2026-08-31',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('rejects an inverted date range', async () => {
    await expect(
      waitingList.join('p1', {
        treatmentTypeId: 't1',
        dateFrom: '2026-08-31',
        dateTo: '2026-08-01',
      }),
    ).rejects.toThrow();
  });

  it('leave marks the entry cancelled and enforces ownership', async () => {
    const created = await waitingList.join('p1', {
      treatmentTypeId: 't1',
      dateFrom: '2026-08-01',
      dateTo: '2026-08-31',
    });
    await expect(waitingList.leave('other', created.id)).rejects.toBeInstanceOf(ForbiddenException);
    const left = await waitingList.leave('p1', created.id);
    expect(left.status).toBe('cancelled');
  });

  it('creates offers for matching active entries when a slot frees', async () => {
    await waitingList.join('p1', {
      treatmentTypeId: 't1',
      dateFrom: '2026-08-01',
      dateTo: '2026-08-31',
    });
    await waitingList.join('p2', {
      treatmentTypeId: 't1',
      dateFrom: '2026-08-01',
      dateTo: '2026-08-31',
    });
    const created = await matching.onSlotFreed(freed());
    expect(created).toHaveLength(2);
    expect(created.every((o) => o.status === 'pending')).toBe(true);
  });

  it('does not offer to entries outside their preferences', async () => {
    await waitingList.join('p1', {
      treatmentTypeId: 't1',
      dateFrom: '2026-08-01',
      dateTo: '2026-08-31',
      daysOfWeek: [0],
    });
    const created = await matching.onSlotFreed(freed());
    expect(created).toHaveLength(0);
  });

  it('expires stale offers past their TTL', async () => {
    await waitingList.join('p1', {
      treatmentTypeId: 't1',
      dateFrom: '2026-08-01',
      dateTo: '2026-08-31',
    });
    await matching.onSlotFreed(freed());
    const future = new Date(Date.now() + 60 * 60_000).toISOString();
    const count = await matching.expireStaleOffers(future);
    expect(count).toBe(1);
    const pending = await offers.listByPatient('p1', ['pending']);
    expect(pending).toHaveLength(0);
  });

  describe('offer responses', () => {
    let offerService: WaitingOfferService;
    let bookedWith: unknown;

    const appointments = {
      async book(input: unknown) {
        bookedWith = input;
        return { id: 'appt-1' };
      },
    } as unknown as AppointmentsService;

    beforeEach(() => {
      bookedWith = undefined;
      offerService = new WaitingOfferService(offers, entries, appointments, audit);
    });

    it('accept books an appointment, fulfils the entry, and settles siblings', async () => {
      const e1 = await waitingList.join('p1', {
        treatmentTypeId: 't1',
        dateFrom: '2026-08-01',
        dateTo: '2026-08-31',
      });
      await waitingList.join('p2', {
        treatmentTypeId: 't1',
        dateFrom: '2026-08-01',
        dateTo: '2026-08-31',
      });
      const created = await matching.onSlotFreed(freed());
      const mine = created.find((o) => o.patientId === 'p1')!;

      const result = await offerService.accept('p1', mine.id);
      expect(result.appointmentId).toBe('appt-1');
      expect(bookedWith).toMatchObject({ source: 'waiting_list', patientId: 'p1' });

      const entry = await entries.findById(e1.id);
      expect(entry?.status).toBe('fulfilled');

      const siblingPending = await offers.listByPatient('p2', ['pending']);
      expect(siblingPending).toHaveLength(0);
    });

    it("decline marks only the patient's own offer declined", async () => {
      await waitingList.join('p1', {
        treatmentTypeId: 't1',
        dateFrom: '2026-08-01',
        dateTo: '2026-08-31',
      });
      const created = await matching.onSlotFreed(freed());
      const declined = await offerService.decline('p1', created[0].id);
      expect(declined.status).toBe('declined');
    });

    it('accepting an expired offer conflicts', async () => {
      await waitingList.join('p1', {
        treatmentTypeId: 't1',
        dateFrom: '2026-08-01',
        dateTo: '2026-08-31',
      });
      const created = await matching.onSlotFreed(freed());
      await offers.update(created[0].id, { expiresAt: new Date(Date.now() - 1000).toISOString() });
      await expect(offerService.accept('p1', created[0].id)).rejects.toBeInstanceOf(
        ConflictException,
      );
    });
  });
});
