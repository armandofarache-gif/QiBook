import { Injectable } from '@nestjs/common';
import { $Enums, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { dateFromIso, dateOnlyToDate, dateToDateOnly, isoOrUndef } from '../../prisma/time';
import type { TimeRange, WaitingListEntry, WaitingListOffer } from '../entities';
import type {
  WaitingListEntryQuery,
  WaitingListEntryRepository,
  WaitingListOfferRepository,
} from '../repositories';

type EntryRow = Prisma.WaitingListEntryGetPayload<Record<string, never>>;
type OfferRow = Prisma.WaitingListOfferGetPayload<Record<string, never>>;

@Injectable()
export class PrismaWaitingListEntryRepository implements WaitingListEntryRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findById(id: string): Promise<WaitingListEntry | undefined> {
    const row = await this.prisma.waitingListEntry.findUnique({ where: { id } });
    return row ? toEntry(row) : undefined;
  }

  async create(entry: WaitingListEntry): Promise<WaitingListEntry> {
    const row = await this.prisma.waitingListEntry.create({
      data: {
        id: entry.id,
        patientId: entry.patientId,
        treatmentTypeId: entry.treatmentTypeId,
        practitionerId: entry.practitionerId ?? null,
        dateFrom: dateOnlyToDate(entry.dateFrom),
        dateTo: dateOnlyToDate(entry.dateTo),
        daysOfWeek: entry.daysOfWeek,
        timeRanges: entry.timeRanges as unknown as Prisma.InputJsonValue,
        status: entry.status as $Enums.WaitingListStatus,
        createdAt: new Date(entry.createdAt),
        updatedAt: new Date(entry.updatedAt),
        fulfilledAt: dateFromIso(entry.fulfilledAt),
        cancelledAt: dateFromIso(entry.cancelledAt),
      },
    });
    return toEntry(row);
  }

  async update(id: string, patch: Partial<WaitingListEntry>): Promise<WaitingListEntry> {
    const data: Prisma.WaitingListEntryUpdateInput = {};
    if (patch.practitionerId !== undefined) data.practitionerId = patch.practitionerId ?? null;
    if (patch.dateFrom !== undefined) data.dateFrom = dateOnlyToDate(patch.dateFrom);
    if (patch.dateTo !== undefined) data.dateTo = dateOnlyToDate(patch.dateTo);
    if (patch.daysOfWeek !== undefined) data.daysOfWeek = patch.daysOfWeek;
    if (patch.timeRanges !== undefined) {
      data.timeRanges = patch.timeRanges as unknown as Prisma.InputJsonValue;
    }
    if (patch.status !== undefined) data.status = patch.status as $Enums.WaitingListStatus;
    if ('fulfilledAt' in patch) data.fulfilledAt = dateFromIso(patch.fulfilledAt);
    if ('cancelledAt' in patch) data.cancelledAt = dateFromIso(patch.cancelledAt);
    data.updatedAt = new Date();
    const row = await this.prisma.waitingListEntry.update({ where: { id }, data });
    return toEntry(row);
  }

  async list(query?: WaitingListEntryQuery): Promise<WaitingListEntry[]> {
    const rows = await this.prisma.waitingListEntry.findMany({
      where: {
        patientId: query?.patientId,
        treatmentTypeId: query?.treatmentTypeId,
        practitionerId: query?.practitionerId,
        status: query?.statuses ? { in: query.statuses as $Enums.WaitingListStatus[] } : undefined,
      },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map(toEntry);
  }
}

@Injectable()
export class PrismaWaitingListOfferRepository implements WaitingListOfferRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findById(id: string): Promise<WaitingListOffer | undefined> {
    const row = await this.prisma.waitingListOffer.findUnique({ where: { id } });
    return row ? toOffer(row) : undefined;
  }

  async create(offer: WaitingListOffer): Promise<WaitingListOffer> {
    const row = await this.prisma.waitingListOffer.create({
      data: {
        id: offer.id,
        entryId: offer.entryId,
        patientId: offer.patientId,
        practitionerId: offer.practitionerId,
        treatmentTypeId: offer.treatmentTypeId,
        startAt: new Date(offer.startAt),
        endAt: new Date(offer.endAt),
        status: offer.status as $Enums.WaitingOfferStatus,
        expiresAt: new Date(offer.expiresAt),
        createdAt: new Date(offer.createdAt),
        respondedAt: dateFromIso(offer.respondedAt),
        appointmentId: offer.appointmentId ?? null,
      },
    });
    return toOffer(row);
  }

  async update(id: string, patch: Partial<WaitingListOffer>): Promise<WaitingListOffer> {
    const data: Prisma.WaitingListOfferUpdateInput = {};
    if (patch.status !== undefined) data.status = patch.status as $Enums.WaitingOfferStatus;
    if ('respondedAt' in patch) data.respondedAt = dateFromIso(patch.respondedAt);
    if ('appointmentId' in patch) data.appointmentId = patch.appointmentId ?? null;
    if (patch.expiresAt !== undefined) data.expiresAt = new Date(patch.expiresAt);
    const row = await this.prisma.waitingListOffer.update({ where: { id }, data });
    return toOffer(row);
  }

  async listByPatient(
    patientId: string,
    statuses?: WaitingListOffer['status'][],
  ): Promise<WaitingListOffer[]> {
    const rows = await this.prisma.waitingListOffer.findMany({
      where: {
        patientId,
        status: statuses ? { in: statuses as $Enums.WaitingOfferStatus[] } : undefined,
      },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map(toOffer);
  }

  async listExpired(now: string): Promise<WaitingListOffer[]> {
    const rows = await this.prisma.waitingListOffer.findMany({
      where: { status: 'pending', expiresAt: { lte: new Date(now) } },
    });
    return rows.map(toOffer);
  }

  async listPendingForSlot(practitionerId: string, startAt: string): Promise<WaitingListOffer[]> {
    const rows = await this.prisma.waitingListOffer.findMany({
      where: { status: 'pending', practitionerId, startAt: new Date(startAt) },
    });
    return rows.map(toOffer);
  }
}

function toEntry(row: EntryRow): WaitingListEntry {
  return {
    id: row.id,
    patientId: row.patientId,
    treatmentTypeId: row.treatmentTypeId,
    practitionerId: row.practitionerId ?? undefined,
    dateFrom: dateToDateOnly(row.dateFrom),
    dateTo: dateToDateOnly(row.dateTo),
    daysOfWeek: row.daysOfWeek,
    timeRanges: (row.timeRanges as unknown as TimeRange[]) ?? [],
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    fulfilledAt: isoOrUndef(row.fulfilledAt),
    cancelledAt: isoOrUndef(row.cancelledAt),
  };
}

function toOffer(row: OfferRow): WaitingListOffer {
  return {
    id: row.id,
    entryId: row.entryId,
    patientId: row.patientId,
    practitionerId: row.practitionerId,
    treatmentTypeId: row.treatmentTypeId,
    startAt: row.startAt.toISOString(),
    endAt: row.endAt.toISOString(),
    status: row.status,
    expiresAt: row.expiresAt.toISOString(),
    createdAt: row.createdAt.toISOString(),
    respondedAt: isoOrUndef(row.respondedAt),
    appointmentId: row.appointmentId ?? undefined,
  };
}
