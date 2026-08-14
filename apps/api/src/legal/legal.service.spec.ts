import { ConflictException, NotFoundException } from '@nestjs/common';
import { AuditLogService } from '../auth/audit/audit-log.service';
import { InMemoryLegalDocumentRepository } from './persistence/in-memory.repositories';
import { LegalService } from './legal.service';

describe('LegalService', () => {
  let repo: InMemoryLegalDocumentRepository;
  let service: LegalService;

  beforeEach(() => {
    repo = new InMemoryLegalDocumentRepository();
    service = new LegalService(repo, new AuditLogService());
  });

  const draftInput = {
    type: 'terms' as const,
    version: '1.0',
    title: 'תנאי שימוש',
    body: 'ברוכים הבאים',
  };

  it('defaults a draft to Hebrew locale, markdown, draft status', async () => {
    const draft = await service.createDraft(draftInput);
    expect(draft).toMatchObject({
      locale: 'he',
      contentFormat: 'markdown',
      status: 'draft',
    });
    expect(draft.publishedAt).toBeUndefined();
  });

  it('rejects a duplicate (type, locale, version)', async () => {
    await service.createDraft(draftInput);
    await expect(service.createDraft(draftInput)).rejects.toBeInstanceOf(ConflictException);
  });

  it('publish sets status/publishedAt and exposes the current document', async () => {
    const draft = await service.createDraft(draftInput);
    const published = await service.publish(draft.id);
    expect(published.status).toBe('published');
    expect(published.publishedAt).toBeDefined();
    expect(published.effectiveAt).toBeDefined();

    const current = await service.getCurrent('terms', 'he');
    expect(current.id).toBe(draft.id);
  });

  it('publishing a new version archives the previous published one', async () => {
    const v1 = await service.createDraft(draftInput);
    await service.publish(v1.id);
    const v2 = await service.createDraft({ ...draftInput, version: '2.0' });
    await service.publish(v2.id);

    const current = await service.getCurrent('terms', 'he');
    expect(current.id).toBe(v2.id);
    const stale = await service.getById(v1.id);
    expect(stale.status).toBe('archived');
  });

  it('cannot publish an archived document', async () => {
    const v1 = await service.createDraft(draftInput);
    await service.publish(v1.id);
    const v2 = await service.createDraft({ ...draftInput, version: '2.0' });
    await service.publish(v2.id);
    await expect(service.publish(v1.id)).rejects.toBeInstanceOf(ConflictException);
  });

  it('getCurrent throws when nothing is published', async () => {
    await expect(service.getCurrent('privacy_policy', 'he')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('falls back to Hebrew when the requested locale has no published version', async () => {
    const draft = await service.createDraft(draftInput);
    await service.publish(draft.id);
    const current = await service.getCurrent('terms', 'en');
    expect(current.id).toBe(draft.id);
    expect(current.locale).toBe('he');
  });

  it('listCurrent returns only published documents per type', async () => {
    const terms = await service.createDraft(draftInput);
    await service.publish(terms.id);
    await service.createDraft({ ...draftInput, type: 'privacy_policy', title: 'פרטיות' });

    const current = await service.listCurrent('he');
    expect(current).toHaveLength(1);
    expect(current[0].type).toBe('terms');
  });
});
