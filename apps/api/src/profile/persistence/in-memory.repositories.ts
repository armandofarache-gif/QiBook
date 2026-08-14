import { Injectable } from '@nestjs/common';
import type { Consent } from '../entities';
import type { ConsentRepository } from '../repositories';

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

@Injectable()
export class InMemoryConsentRepository implements ConsentRepository {
  private readonly store: Consent[] = [];

  async append(consent: Consent): Promise<Consent> {
    this.store.push(clone(consent));
    return clone(consent);
  }

  async listByUser(userId: string): Promise<Consent[]> {
    // Records are appended in chronological order, so reversing insertion order
    // yields most-recent-first deterministically (createdAt alone can tie).
    return this.store
      .filter((c) => c.userId === userId)
      .reverse()
      .map(clone);
  }
}
