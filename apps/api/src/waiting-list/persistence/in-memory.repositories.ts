import { Injectable } from '@nestjs/common';
import type { WaitingListEntry, WaitingListOffer } from '../entities';
import type {
  WaitingListEntryQuery,
  WaitingListEntryRepository,
  WaitingListOfferRepository,
} from '../repositories';

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

@Injectable()
export class InMemoryWaitingListEntryRepository implements WaitingListEntryRepository {
  private readonly byId = new Map<string, WaitingListEntry>();

  async findById(id: string): Promise<WaitingListEntry | undefined> {
    const found = this.byId.get(id);
    return found ? clone(found) : undefined;
  }

  async create(entry: WaitingListEntry): Promise<WaitingListEntry> {
    this.byId.set(entry.id, clone(entry));
    return clone(entry);
  }

  async update(id: string, patch: Partial<WaitingListEntry>): Promise<WaitingListEntry> {
    const existing = this.byId.get(id);
    if (!existing) throw new Error(`Waiting-list entry ${id} not found`);
    const updated = { ...existing, ...clone(patch) };
    this.byId.set(id, updated);
    return clone(updated);
  }

  async list(query?: WaitingListEntryQuery): Promise<WaitingListEntry[]> {
    return [...this.byId.values()]
      .filter((e) => {
        if (query?.patientId && e.patientId !== query.patientId) return false;
        if (query?.treatmentTypeId && e.treatmentTypeId !== query.treatmentTypeId) return false;
        if (query?.practitionerId && e.practitionerId !== query.practitionerId) return false;
        if (query?.statuses && !query.statuses.includes(e.status)) return false;
        return true;
      })
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .map(clone);
  }
}

@Injectable()
export class InMemoryWaitingListOfferRepository implements WaitingListOfferRepository {
  private readonly byId = new Map<string, WaitingListOffer>();

  async findById(id: string): Promise<WaitingListOffer | undefined> {
    const found = this.byId.get(id);
    return found ? clone(found) : undefined;
  }

  async create(offer: WaitingListOffer): Promise<WaitingListOffer> {
    this.byId.set(offer.id, clone(offer));
    return clone(offer);
  }

  async update(id: string, patch: Partial<WaitingListOffer>): Promise<WaitingListOffer> {
    const existing = this.byId.get(id);
    if (!existing) throw new Error(`Waiting-list offer ${id} not found`);
    const updated = { ...existing, ...clone(patch) };
    this.byId.set(id, updated);
    return clone(updated);
  }

  async listByPatient(
    patientId: string,
    statuses?: WaitingListOffer['status'][],
  ): Promise<WaitingListOffer[]> {
    return [...this.byId.values()]
      .filter((o) => o.patientId === patientId && (!statuses || statuses.includes(o.status)))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(clone);
  }

  async listExpired(now: string): Promise<WaitingListOffer[]> {
    return [...this.byId.values()]
      .filter((o) => o.status === 'pending' && o.expiresAt <= now)
      .map(clone);
  }

  async listPendingForSlot(practitionerId: string, startAt: string): Promise<WaitingListOffer[]> {
    return [...this.byId.values()]
      .filter(
        (o) =>
          o.status === 'pending' && o.practitionerId === practitionerId && o.startAt === startAt,
      )
      .map(clone);
  }
}
