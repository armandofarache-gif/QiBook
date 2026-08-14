import { BadRequestException, NotFoundException } from '@nestjs/common';
import {
  InMemoryAvailabilityExceptionRepository,
  InMemoryAvailabilityRuleRepository,
  InMemoryPractitionerRepository,
} from '../persistence/in-memory.repositories';
import { AvailabilityService } from './availability.service';

describe('AvailabilityService', () => {
  let rules: InMemoryAvailabilityRuleRepository;
  let exceptions: InMemoryAvailabilityExceptionRepository;
  let practitioners: InMemoryPractitionerRepository;
  let service: AvailabilityService;
  let practitionerId: string;

  beforeEach(async () => {
    rules = new InMemoryAvailabilityRuleRepository();
    exceptions = new InMemoryAvailabilityExceptionRepository();
    practitioners = new InMemoryPractitionerRepository();
    service = new AvailabilityService(rules, exceptions, practitioners);

    const now = new Date().toISOString();
    const practitioner = await practitioners.create({
      id: 'p1',
      displayName: 'Dr. Test',
      timezone: 'Asia/Jerusalem',
      active: true,
      createdAt: now,
      updatedAt: now,
    });
    practitionerId = practitioner.id;
  });

  it('creates a weekly rule with a break inside the window', async () => {
    const rule = await service.createRule(practitionerId, {
      dayOfWeek: 1,
      startTime: '09:00',
      endTime: '17:00',
      breaks: [{ startTime: '12:00', endTime: '12:30' }],
    });

    expect(rule.maxConcurrent).toBe(1);
    expect(rule.breaks).toHaveLength(1);
    expect(rule.breaks[0].id).toBeTruthy();
  });

  it('rejects an inverted working window', async () => {
    await expect(
      service.createRule(practitionerId, {
        dayOfWeek: 1,
        startTime: '17:00',
        endTime: '09:00',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects a break outside the working window', async () => {
    await expect(
      service.createRule(practitionerId, {
        dayOfWeek: 1,
        startTime: '09:00',
        endTime: '12:00',
        breaks: [{ startTime: '13:00', endTime: '13:30' }],
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('requires times for an open exception', async () => {
    await expect(
      service.upsertException(practitionerId, { date: '2026-04-13', isOpen: true }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('upserts a closed exception idempotently per date', async () => {
    await service.upsertException(practitionerId, { date: '2026-04-13', isOpen: false });
    await service.upsertException(practitionerId, {
      date: '2026-04-13',
      isOpen: false,
      reason: 'Holiday',
    });

    const list = await service.listExceptions(practitionerId);
    expect(list).toHaveLength(1);
    expect(list[0].reason).toBe('Holiday');
  });

  it('rejects rules for an unknown practitioner', async () => {
    await expect(
      service.createRule('missing', { dayOfWeek: 1, startTime: '09:00', endTime: '17:00' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
