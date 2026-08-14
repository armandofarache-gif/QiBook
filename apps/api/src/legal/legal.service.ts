import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { AuditAction, AuditLogService } from '../auth/audit/audit-log.service';
import {
  DEFAULT_LEGAL_LOCALE,
  LEGAL_LOCALES,
  type LegalDocument,
  type LegalDocumentType,
} from './entities';
import { LEGAL_DOCUMENT_REPOSITORY, type LegalDocumentRepository } from './repositories';

export interface CreateLegalDocumentInput {
  type: LegalDocumentType;
  locale?: string;
  version: string;
  title: string;
  body: string;
  contentFormat?: string;
  effectiveAt?: string;
}

/**
 * Legal document management (spec §21). Patients read the current published
 * terms/privacy (localized, Hebrew by default); admins draft and publish new
 * versions. Publishing archives the previously published version for the same
 * (type, locale). Consents reference the published version.
 */
@Injectable()
export class LegalService {
  constructor(
    @Inject(LEGAL_DOCUMENT_REPOSITORY)
    private readonly documents: LegalDocumentRepository,
    private readonly audit: AuditLogService,
  ) {}

  /** Current published document per type for a locale (Hebrew fallback). */
  async listCurrent(locale?: string): Promise<LegalDocument[]> {
    const resolved = this.resolveLocale(locale);
    const found = await Promise.all([
      this.findCurrent('terms', resolved),
      this.findCurrent('privacy_policy', resolved),
    ]);
    return found.filter((d): d is LegalDocument => d !== undefined);
  }

  /** Current published document for a type; 404 when none exists. */
  async getCurrent(type: LegalDocumentType, locale?: string): Promise<LegalDocument> {
    const found = await this.findCurrent(type, this.resolveLocale(locale));
    if (!found) throw new NotFoundException('No published document for this type');
    return found;
  }

  /** Current published document or undefined (Hebrew fallback). */
  async findCurrent(type: LegalDocumentType, locale?: string): Promise<LegalDocument | undefined> {
    const resolved = this.resolveLocale(locale);
    const direct = await this.documents.findPublished(type, resolved);
    if (direct) return direct;
    if (resolved !== DEFAULT_LEGAL_LOCALE) {
      return this.documents.findPublished(type, DEFAULT_LEGAL_LOCALE);
    }
    return undefined;
  }

  async list(query?: { type?: LegalDocumentType; locale?: string }): Promise<LegalDocument[]> {
    return this.documents.list(query);
  }

  async getById(id: string): Promise<LegalDocument> {
    const found = await this.documents.findById(id);
    if (!found) throw new NotFoundException('Legal document not found');
    return found;
  }

  async createDraft(input: CreateLegalDocumentInput): Promise<LegalDocument> {
    const locale = this.resolveLocale(input.locale);
    const existing = await this.documents.findByVersion(input.type, locale, input.version);
    if (existing) {
      throw new ConflictException('A document with this type, locale, and version exists');
    }
    const now = new Date().toISOString();
    const document: LegalDocument = {
      id: randomUUID(),
      type: input.type,
      locale,
      version: input.version,
      title: input.title,
      body: input.body,
      contentFormat: input.contentFormat ?? 'markdown',
      status: 'draft',
      effectiveAt: input.effectiveAt,
      createdAt: now,
      updatedAt: now,
    };
    const created = await this.documents.create(document);
    this.audit.record({
      action: AuditAction.LegalDocumentCreated,
      entityType: 'legal_document',
      entityId: created.id,
      metadata: { type: created.type, locale: created.locale, version: created.version },
    });
    return created;
  }

  /** Publish a draft, archiving the previously published (type, locale). */
  async publish(id: string): Promise<LegalDocument> {
    const draft = await this.getById(id);
    if (draft.status === 'published') return draft;
    if (draft.status === 'archived') {
      throw new ConflictException('Archived documents cannot be published');
    }

    const current = await this.documents.findPublished(draft.type, draft.locale);
    if (current && current.id !== draft.id) {
      await this.documents.update(current.id, { status: 'archived' });
      this.audit.record({
        action: AuditAction.LegalDocumentArchived,
        entityType: 'legal_document',
        entityId: current.id,
      });
    }

    const now = new Date().toISOString();
    const published = await this.documents.update(id, {
      status: 'published',
      publishedAt: now,
      effectiveAt: draft.effectiveAt ?? now,
    });
    this.audit.record({
      action: AuditAction.LegalDocumentPublished,
      entityType: 'legal_document',
      entityId: id,
      metadata: { type: published.type, locale: published.locale, version: published.version },
    });
    return published;
  }

  private resolveLocale(locale?: string): string {
    if (!locale) return DEFAULT_LEGAL_LOCALE;
    if (!(LEGAL_LOCALES as readonly string[]).includes(locale)) {
      throw new BadRequestException(`Unsupported locale: ${locale}`);
    }
    return locale;
  }
}
