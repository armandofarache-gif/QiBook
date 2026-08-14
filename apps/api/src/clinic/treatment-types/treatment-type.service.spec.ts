import { NotFoundException } from '@nestjs/common';
import { InMemoryTreatmentTypeRepository } from '../persistence/in-memory.repositories';
import { TreatmentTypeService } from './treatment-type.service';

describe('TreatmentTypeService', () => {
  let repository: InMemoryTreatmentTypeRepository;
  let service: TreatmentTypeService;

  beforeEach(() => {
    repository = new InMemoryTreatmentTypeRepository();
    service = new TreatmentTypeService(repository);
  });

  it('creates a treatment with sensible defaults', async () => {
    const created = await service.create({ name: 'Acupuncture', durationMinutes: 60 });

    expect(created.id).toBeTruthy();
    expect(created.active).toBe(true);
    expect(created.bookableOnline).toBe(true);
    expect(created.bufferBeforeMinutes).toBe(0);
    expect(created.bufferAfterMinutes).toBe(0);
  });

  it('excludes inactive and non-online treatments from the public catalogue', async () => {
    const visible = await service.create({ name: 'Visible', durationMinutes: 30 });
    await service.create({ name: 'Hidden', durationMinutes: 30, bookableOnline: false });
    await service.create({ name: 'Inactive', durationMinutes: 30, active: false });

    const publicList = await service.listPublic();

    expect(publicList).toHaveLength(1);
    expect(publicList[0].id).toBe(visible.id);
  });

  it('soft-deletes a treatment (hidden from catalogue, kept in store)', async () => {
    const created = await service.create({ name: 'Cupping', durationMinutes: 45 });

    await service.remove(created.id);

    await expect(service.getById(created.id)).rejects.toBeInstanceOf(NotFoundException);
    expect(await service.listPublic()).toHaveLength(0);
    expect(await service.listAll(true)).toHaveLength(1);
  });

  it('throws when updating a missing treatment', async () => {
    await expect(service.update('missing', { name: 'x' })).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
