import { Injectable } from '@nestjs/common';
import { $Enums, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import type { Consent } from '../entities';
import type { ConsentRepository } from '../repositories';

type ConsentRow = Prisma.ConsentGetPayload<Record<string, never>>;

@Injectable()
export class PrismaConsentRepository implements ConsentRepository {
  constructor(private readonly prisma: PrismaService) {}

  async append(consent: Consent): Promise<Consent> {
    const row = await this.prisma.consent.create({
      data: {
        id: consent.id,
        userId: consent.userId,
        type: consent.type as $Enums.ConsentType,
        status: consent.status as $Enums.ConsentStatus,
        documentVersion: consent.documentVersion ?? null,
        source: consent.source,
        ip: consent.ip ?? null,
        userAgent: consent.userAgent ?? null,
      },
    });
    return this.toEntity(row);
  }

  async listByUser(userId: string): Promise<Consent[]> {
    const rows = await this.prisma.consent.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((r) => this.toEntity(r));
  }

  private toEntity(row: ConsentRow): Consent {
    return {
      id: row.id,
      userId: row.userId,
      type: row.type,
      status: row.status,
      documentVersion: row.documentVersion ?? undefined,
      source: row.source,
      ip: row.ip ?? undefined,
      userAgent: row.userAgent ?? undefined,
      createdAt: row.createdAt.toISOString(),
    };
  }
}
