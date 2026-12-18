export interface CountdownBreakdown {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalMilliseconds: number;
}

export interface CountdownSnapshot {
  timezone: string;
  targetYear: number;
  serverTimeMs: number;
  serverTimeIso: string;
  targetTimeMs: number;
  targetTimeIso: string;
  remaining: CountdownBreakdown;
  yearProgressPercent: number;
  isNewYearDay: boolean;
  celebratedYear: number | null;
}

export interface WorldZoneSnapshot {
  id: string;
  city: string;
  country: string;
  timezone: string;
  localTimeFormatted: string;
  targetYear: number;
  remainingMs: number;
  hasReachedMidnight: boolean;
}

export type WishCategory =
  | 'Dream'
  | 'Health'
  | 'Career'
  | 'Travel'
  | 'Learning'
  | 'Kindness';

export interface Wish {
  id: string;
  author: string;
  message: string;
  category: WishCategory;
  cheers: number;
  createdAt: string;
}

export interface WishesResponse {
  categories: WishCategory[];
  wishes: Wish[];
}
