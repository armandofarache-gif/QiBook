import { Injectable } from '@nestjs/common';
import { $Enums, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { dateFromIso, isoOrUndef } from '../../prisma/time';
import type { LegalDocument, LegalDocumentType } from '../entities';
import type { LegalDocumentQuery, LegalDocumentRepository } from '../repositories';

type LegalDocumentRow = Prisma.LegalDocumentGetPayload<Record<string, never>>;

@Injectable()
export class PrismaLegalDocumentRepository implements LegalDocumentRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findById(id: string): Promise<LegalDocument | undefined> {
    const row = await this.prisma.legalDocument.findUnique({ where: { id } });
    return row ? toEntity(row) : undefined;
  }

  async findByVersion(
    type: LegalDocumentType,
    locale: string,
    version: string,
  ): Promise<LegalDocument | undefined> {
    const row = await this.prisma.legalDocument.findUnique({
      where: { type_locale_version: { type: type as $Enums.LegalDocumentType, locale, version } },
    });
    return row ? toEntity(row) : undefined;
  }

  async findPublished(type: LegalDocumentType, locale: string): Promise<LegalDocument | undefined> {
    const row = await this.prisma.legalDocument.findFirst({
      where: { type: type as $Enums.LegalDocumentType, locale, status: 'published' },
    });
    return row ? toEntity(row) : undefined;
  }

  async create(document: LegalDocument): Promise<LegalDocument> {
    const row = await this.prisma.legalDocument.create({
      data: {
        id: document.id,
        type: document.type as $Enums.LegalDocumentType,
        locale: document.locale,
        version: document.version,
        title: document.title,
        body: document.body,
        contentFormat: document.contentFormat,
        status: document.status as $Enums.LegalDocumentStatus,
        publishedAt: dateFromIso(document.publishedAt),
        effectiveAt: dateFromIso(document.effectiveAt),
        createdAt: new Date(document.createdAt),
        updatedAt: new Date(document.updatedAt),
      },
    });
    return toEntity(row);
  }

  async update(id: string, patch: Partial<LegalDocument>): Promise<LegalDocument> {
    const data: Prisma.LegalDocumentUpdateInput = {};
    if (patch.title !== undefined) data.title = patch.title;
    if (patch.body !== undefined) data.body = patch.body;
    if (patch.contentFormat !== undefined) data.contentFormat = patch.contentFormat;
    if (patch.status !== undefined) data.status = patch.status as $Enums.LegalDocumentStatus;
    if ('publishedAt' in patch) data.publishedAt = dateFromIso(patch.publishedAt);
    if ('effectiveAt' in patch) data.effectiveAt = dateFromIso(patch.effectiveAt);
    const row = await this.prisma.legalDocument.update({ where: { id }, data });
    return toEntity(row);
  }

  async list(query?: LegalDocumentQuery): Promise<LegalDocument[]> {
    const rows = await this.prisma.legalDocument.findMany({
      where: {
        type: query?.type as $Enums.LegalDocumentType | undefined,
        locale: query?.locale,
        status: query?.status as $Enums.LegalDocumentStatus | undefined,
      },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map(toEntity);
  }
}

function toEntity(row: LegalDocumentRow): LegalDocument {
  return {
    id: row.id,
    type: row.type,
    locale: row.locale,
    version: row.version,
    title: row.title,
    body: row.body,
    contentFormat: row.contentFormat,
    status: row.status,
    publishedAt: isoOrUndef(row.publishedAt),
    effectiveAt: isoOrUndef(row.effectiveAt),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}
