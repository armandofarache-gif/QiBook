import type { LegalDocument, LegalDocumentStatus, LegalDocumentType } from './entities';

/**
 * Legal document repository port + DI token (ADR-0011). In-memory adapter backs
 * tests; Prisma adapter backs runtime.
 */
export const LEGAL_DOCUMENT_REPOSITORY = Symbol('LEGAL_DOCUMENT_REPOSITORY');

export interface LegalDocumentQuery {
  type?: LegalDocumentType;
  locale?: string;
  status?: LegalDocumentStatus;
}

export interface LegalDocumentRepository {
  findById(id: string): Promise<LegalDocument | undefined>;
  findByVersion(
    type: LegalDocumentType,
    locale: string,
    version: string,
  ): Promise<LegalDocument | undefined>;
  /** The published document for a (type, locale), if any. */
  findPublished(type: LegalDocumentType, locale: string): Promise<LegalDocument | undefined>;
  create(document: LegalDocument): Promise<LegalDocument>;
  update(id: string, patch: Partial<LegalDocument>): Promise<LegalDocument>;
  list(query?: LegalDocumentQuery): Promise<LegalDocument[]>;
}
