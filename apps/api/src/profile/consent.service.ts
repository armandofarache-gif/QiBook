import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { USER_REPOSITORY, type UserRepository } from '../auth/persistence/repositories';
import { LegalService } from '../legal/legal.service';
import { LEGAL_DOCUMENT_TYPES, type LegalDocumentType } from '../legal/entities';
import { CONSENT_TYPES, type Consent, type ConsentStatus, type ConsentType } from './entities';
import { CONSENT_REPOSITORY, type ConsentRepository } from './repositories';

/** Current state of a single consent type for a user. */
export interface ConsentState {
  type: ConsentType;
  status: ConsentStatus;
  documentVersion?: string;
  /** Timestamp of the most recent action, or undefined if never recorded. */
  updatedAt?: string;
}

export interface RecordConsentInput {
  type: ConsentType;
  status: ConsentStatus;
  documentVersion?: string;
}

/** Audit metadata captured from the originating request. */
export interface ConsentContext {
  source: string;
  ip?: string;
  userAgent?: string;
}

/**
 * Consent management (Phase 5, spec §21). Consents form an append-only log; the
 * current state per type is the most recent record. Each grant or withdrawal is
 * an explicit, separate action — nothing is pre-selected.
 */
@Injectable()
export class ConsentService {
  constructor(
    @Inject(CONSENT_REPOSITORY) private readonly consents: ConsentRepository,
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    private readonly legal: LegalService,
  ) {}

  /** Current state for every known consent type (defaults to `withdrawn`). */
  async getCurrent(userId: string): Promise<ConsentState[]> {
    const history = await this.consents.listByUser(userId);
    return CONSENT_TYPES.map((type) => {
      // History is ordered most-recent first, so the first match is current.
      const latest = history.find((c) => c.type === type);
      return {
        type,
        status: latest?.status ?? 'withdrawn',
        documentVersion: latest?.documentVersion,
        updatedAt: latest?.createdAt,
      } satisfies ConsentState;
    });
  }

  /** Append a consent action and return the refreshed current state. */
  async record(
    userId: string,
    input: RecordConsentInput,
    context: ConsentContext,
  ): Promise<ConsentState[]> {
    const documentVersion = await this.resolveDocumentVersion(userId, input);
    const consent: Consent = {
      id: randomUUID(),
      userId,
      type: input.type,
      status: input.status,
      documentVersion,
      source: context.source,
      ip: context.ip,
      userAgent: context.userAgent,
      createdAt: new Date().toISOString(),
    };
    await this.consents.append(consent);
    return this.getCurrent(userId);
  }

  /** Full consent history, most recent first. */
  async history(userId: string): Promise<Consent[]> {
    return this.consents.listByUser(userId);
  }

  /**
   * For legal consents (terms/privacy) granted without an explicit version,
   * stamp the current published document version in the user's language so the
   * record reflects exactly what was agreed to.
   */
  private async resolveDocumentVersion(
    userId: string,
    input: RecordConsentInput,
  ): Promise<string | undefined> {
    if (input.documentVersion) return input.documentVersion;
    if (input.status !== 'granted') return undefined;
    if (!(LEGAL_DOCUMENT_TYPES as readonly string[]).includes(input.type)) return undefined;

    const user = await this.users.findById(userId);
    const current = await this.legal.findCurrent(input.type as LegalDocumentType, user?.language);
    return current?.version;
  }
}
