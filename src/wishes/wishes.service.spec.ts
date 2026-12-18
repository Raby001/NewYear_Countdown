import { BadRequestException, NotFoundException } from '@nestjs/common';
import { promises as fs } from 'node:fs';
import { join } from 'node:path';
import { WishesService } from './wishes.service';

describe('WishesService', () => {
  let service: WishesService;
  const dataFile = join(process.cwd(), 'data', 'wishes.json');

  beforeEach(async () => {
    await fs.rm(dataFile, { force: true });
    service = new WishesService();
    await service.loadFromDisk();
  });

  afterAll(async () => {
    await fs.rm(dataFile, { force: true });
  });

  it('seeds initial wishes and creates a new wish', async () => {
    const initial = service.findAll();
    expect(initial.length).toBeGreaterThan(0);

    const created = await service.create({
      author: 'Vannak',
      message: 'Read twelve books and learn Rust this year.',
      category: 'Learning',
    });

    expect(created.author).toBe('Vannak');
    expect(created.cheers).toBe(0);
    expect(service.findAll()[0].id).toBe(created.id);
  });

  it('increments cheers on an existing wish', async () => {
    const target = service.findAll()[0];
    const beforeCheers = target.cheers;
    const updated = await service.cheer(target.id);
    expect(updated.cheers).toBe(beforeCheers + 1);
  });

  it('throws on invalid wish payload or missing wish ID', async () => {
    await expect(
      service.create({ author: '', message: 'Hi', category: 'Dream' }),
    ).rejects.toThrow(BadRequestException);

    await expect(service.cheer('non-existent-id')).rejects.toThrow(NotFoundException);
  });
});
