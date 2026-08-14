/**
 * Legal document domain entities (spec §21). Documents are versioned and
 * localized; consents reference a specific published version. Hebrew ("he") is
 * the primary locale for this clinic app.
 */

export const LEGAL_DOCUMENT_TYPES = ['terms', 'privacy_policy'] as const;

export type LegalDocumentType = (typeof LEGAL_DOCUMENT_TYPES)[number];

export const LEGAL_LOCALES = ['he', 'en'] as const;

export type LegalLocale = (typeof LEGAL_LOCALES)[number];

/** Default locale for the app. */
export const DEFAULT_LEGAL_LOCALE: LegalLocale = 'he';

export type LegalDocumentStatus = 'draft' | 'published' | 'archived';

export interface LegalDocument {
  id: string;
  type: LegalDocumentType;
  locale: string;
  version: string;
  title: string;
  body: string;
  /** Body markup format; `markdown` today. */
  contentFormat: string;
  status: LegalDocumentStatus;
  publishedAt?: string;
  effectiveAt?: string;
  createdAt: string;
  updatedAt: string;
}
