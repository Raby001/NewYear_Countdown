import {
  BadRequestException,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { promises as fs } from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { Subject } from 'rxjs';

export const WISH_CATEGORIES = [
  'Dream',
  'Health',
  'Career',
  'Travel',
  'Learning',
  'Kindness',
] as const;

export type WishCategory = (typeof WISH_CATEGORIES)[number];

export interface Wish {
  id: string;
  author: string;
  message: string;
  category: WishCategory;
  cheers: number;
  createdAt: string;
}

export interface CreateWishPayload {
  author?: unknown;
  message?: unknown;
  category?: unknown;
}

export type WishEvent =
  | { kind: 'created'; wish: Wish }
  | { kind: 'cheered'; wish: Wish };

const DEFAULT_SEED_WISHES: Wish[] = [
  {
    id: 'seed-1',
    author: 'Sophea',
    message: 'Wishing everyone steady health, meaningful friendships, and fearless curiosity in the new year.',
    category: 'Kindness',
    cheers: 18,
    createdAt: '2026-12-15T10:00:00.000Z',
  },
  {
    id: 'seed-2',
    author: 'Dara',
    message: 'Ship my first full-stack project before spring and mentor two junior developers.',
    category: 'Career',
    cheers: 14,
    createdAt: '2026-12-16T14:30:00.000Z',
  },
  {
    id: 'seed-3',
    author: 'Mina',
    message: 'Run 5K three mornings a week and finally watch the sunrise from Angkor Wat.',
    category: 'Health',
    cheers: 11,
    createdAt: '2026-12-17T08:15:00.000Z',
  },
];

@Injectable()
export class WishesService implements OnModuleInit {
  private readonly dataDir = join(process.cwd(), 'data');
  private readonly dataFile = join(this.dataDir, 'wishes.json');
  private wishes: Wish[] = [];
  private readonly eventsSubject = new Subject<WishEvent>();
  readonly events$ = this.eventsSubject.asObservable();

  async onModuleInit() {
    await this.loadFromDisk();
  }

  async loadFromDisk(): Promise<void> {
    try {
      const raw = await fs.readFile(this.dataFile, 'utf-8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        this.wishes = parsed;
        return;
      }
    } catch {
      // File missing or unreadable; initialize with seed wishes below.
    }

    this.wishes = [...DEFAULT_SEED_WISHES];
    await this.persistToDisk();
  }

  private async persistToDisk(): Promise<void> {
    await fs.mkdir(this.dataDir, { recursive: true });
    await fs.writeFile(this.dataFile, JSON.stringify(this.wishes, null, 2), 'utf-8');
  }

  findAll(): Wish[] {
    return [...this.wishes].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  }

  async create(payload: CreateWishPayload): Promise<Wish> {
    if (typeof payload.author !== 'string' || typeof payload.message !== 'string') {
      throw new BadRequestException('Both author and message must be strings.');
    }

    const author = payload.author.trim();
    const message = payload.message.trim();
    const rawCategory = typeof payload.category === 'string' ? payload.category.trim() : 'Dream';

    if (author.length < 1 || author.length > 40) {
      throw new BadRequestException('Author name must be between 1 and 40 characters.');
    }

    if (message.length < 3 || message.length > 240) {
      throw new BadRequestException('Wish message must be between 3 and 240 characters.');
    }

    if (!WISH_CATEGORIES.includes(rawCategory as WishCategory)) {
      throw new BadRequestException(
        `Category must be one of: ${WISH_CATEGORIES.join(', ')}.`,
      );
    }

    const wish: Wish = {
      id: randomUUID(),
      author,
      message,
      category: rawCategory as WishCategory,
      cheers: 0,
      createdAt: new Date().toISOString(),
    };

    this.wishes.unshift(wish);
    if (this.wishes.length > 200) {
      this.wishes = this.wishes.slice(0, 200);
    }

    await this.persistToDisk();
    this.eventsSubject.next({ kind: 'created', wish });
    return wish;
  }

  async cheer(id: string): Promise<Wish> {
    const target = this.wishes.find((item) => item.id === id);
    if (!target) {
      throw new NotFoundException(`Wish "${id}" not found.`);
    }

    target.cheers += 1;
    await this.persistToDisk();
    this.eventsSubject.next({ kind: 'cheered', wish: target });
    return target;
  }
}
