import { InMemoryConsentRepository } from './persistence/in-memory.repositories';
import { ConsentService } from './consent.service';
import type { LegalService } from '../legal/legal.service';
import type { UserRepository } from '../auth/persistence/repositories';

describe('ConsentService', () => {
  let repo: InMemoryConsentRepository;
  let service: ConsentService;
  const ctx = { source: 'patient_app', ip: '203.0.113.5', userAgent: 'jest' };

  beforeEach(() => {
    repo = new InMemoryConsentRepository();
    const users = { findById: async () => undefined } as unknown as UserRepository;
    const legal = { findCurrent: async () => undefined } as unknown as LegalService;
    service = new ConsentService(repo, users, legal);
  });

  it('defaults every consent type to withdrawn', async () => {
    const current = await service.getCurrent('user-1');
    expect(current).toHaveLength(6);
    expect(current.every((c) => c.status === 'withdrawn')).toBe(true);
    expect(current.every((c) => c.updatedAt === undefined)).toBe(true);
  });

  it('records a grant and reflects it in the current state', async () => {
    const current = await service.record(
      'user-1',
      { type: 'terms', status: 'granted', documentVersion: 'v1' },
      ctx,
    );
    const terms = current.find((c) => c.type === 'terms');
    expect(terms).toMatchObject({ status: 'granted', documentVersion: 'v1' });
    expect(terms?.updatedAt).toBeDefined();
  });

  it('uses the most recent record as current state after withdrawal', async () => {
    await service.record('user-1', { type: 'marketing', status: 'granted' }, ctx);
    await service.record('user-1', { type: 'marketing', status: 'withdrawn' }, ctx);
    const current = await service.getCurrent('user-1');
    expect(current.find((c) => c.type === 'marketing')?.status).toBe('withdrawn');
  });

  it('keeps the full append-only history most recent first', async () => {
    await service.record('user-1', { type: 'push', status: 'granted' }, ctx);
    await service.record('user-1', { type: 'push', status: 'withdrawn' }, ctx);
    const history = await service.history('user-1');
    expect(history).toHaveLength(2);
    expect(history[0].status).toBe('withdrawn');
    expect(history[1].status).toBe('granted');
    expect(history[0].ip).toBe('203.0.113.5');
  });

  it('isolates consents per user', async () => {
    await service.record('user-1', { type: 'terms', status: 'granted' }, ctx);
    const other = await service.getCurrent('user-2');
    expect(other.find((c) => c.type === 'terms')?.status).toBe('withdrawn');
  });
});
