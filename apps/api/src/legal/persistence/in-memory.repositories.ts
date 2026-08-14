import { Injectable } from '@nestjs/common';
import type { LegalDocument, LegalDocumentType } from '../entities';
import type { LegalDocumentQuery, LegalDocumentRepository } from '../repositories';

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

@Injectable()
export class InMemoryLegalDocumentRepository implements LegalDocumentRepository {
  private readonly byId = new Map<string, LegalDocument>();

  async findById(id: string): Promise<LegalDocument | undefined> {
    const found = this.byId.get(id);
    return found ? clone(found) : undefined;
  }

  async findByVersion(
    type: LegalDocumentType,
    locale: string,
    version: string,
  ): Promise<LegalDocument | undefined> {
    const found = [...this.byId.values()].find(
      (d) => d.type === type && d.locale === locale && d.version === version,
    );
    return found ? clone(found) : undefined;
  }

  async findPublished(type: LegalDocumentType, locale: string): Promise<LegalDocument | undefined> {
    const found = [...this.byId.values()].find(
      (d) => d.type === type && d.locale === locale && d.status === 'published',
    );
    return found ? clone(found) : undefined;
  }

  async create(document: LegalDocument): Promise<LegalDocument> {
    this.byId.set(document.id, clone(document));
    return clone(document);
  }

  async update(id: string, patch: Partial<LegalDocument>): Promise<LegalDocument> {
    const existing = this.byId.get(id);
    if (!existing) throw new Error(`Legal document ${id} not found`);
    const updated = { ...existing, ...clone(patch) };
    this.byId.set(id, updated);
    return clone(updated);
  }

  async list(query?: LegalDocumentQuery): Promise<LegalDocument[]> {
    return [...this.byId.values()]
      .filter((d) => {
        if (query?.type && d.type !== query.type) return false;
        if (query?.locale && d.locale !== query.locale) return false;
        if (query?.status && d.status !== query.status) return false;
        return true;
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(clone);
  }
}
