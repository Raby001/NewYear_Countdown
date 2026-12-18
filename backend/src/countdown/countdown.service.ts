import { BadRequestException, Injectable } from '@nestjs/common';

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

interface ZonedParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

const CURATED_WORLD_ZONES: Array<{ id: string; city: string; country: string; timezone: string }> = [
  { id: 'kiritimati', city: 'Kiritimati', country: 'Kiribati', timezone: 'Pacific/Kiritimati' },
  { id: 'auckland', city: 'Auckland', country: 'New Zealand', timezone: 'Pacific/Auckland' },
  { id: 'sydney', city: 'Sydney', country: 'Australia', timezone: 'Australia/Sydney' },
  { id: 'tokyo', city: 'Tokyo', country: 'Japan', timezone: 'Asia/Tokyo' },
  { id: 'phnom-penh', city: 'Phnom Penh', country: 'Cambodia', timezone: 'Asia/Phnom_Penh' },
  { id: 'dubai', city: 'Dubai', country: 'UAE', timezone: 'Asia/Dubai' },
  { id: 'paris', city: 'Paris', country: 'France', timezone: 'Europe/Paris' },
  { id: 'london', city: 'London', country: 'UK', timezone: 'Europe/London' },
  { id: 'new-york', city: 'New York', country: 'USA', timezone: 'America/New_York' },
  { id: 'los-angeles', city: 'Los Angeles', country: 'USA', timezone: 'America/Los_Angeles' },
];

@Injectable()
export class CountdownService {
  validateTimezone(timezone?: string): string {
    const tz = (timezone ?? 'UTC').trim() || 'UTC';
    try {
      new Intl.DateTimeFormat('en-US', { timeZone: tz });
      return tz;
    } catch {
      throw new BadRequestException(`Invalid IANA timezone: "${tz}"`);
    }
  }

  getZonedParts(epochMs: number, timezone: string): ZonedParts {
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    });

    const parts = formatter.formatToParts(new Date(epochMs));
    const map = new Map<string, number>();
    for (const part of parts) {
      if (part.type !== 'literal') {
        map.set(part.type, Number(part.value));
      }
    }

    return {
      year: map.get('year') ?? 1970,
      month: map.get('month') ?? 1,
      day: map.get('day') ?? 1,
      hour: map.get('hour') ?? 0,
      minute: map.get('minute') ?? 0,
      second: map.get('second') ?? 0,
    };
  }

  /**
   * Resolves the exact UTC epoch milliseconds for Jan 1 00:00:00 of `year` in `timezone`.
   */
  zonedNewYearToUtcMs(year: number, timezone: string): number {
    const guessUtc = Date.UTC(year, 0, 1, 0, 0, 0);
    let candidate = guessUtc;

    for (let i = 0; i < 2; i++) {
      const zoned = this.getZonedParts(candidate, timezone);
      const zonedAsUtc = Date.UTC(
        zoned.year,
        zoned.month - 1,
        zoned.day,
        zoned.hour,
        zoned.minute,
        zoned.second,
      );
      const diffMs = zonedAsUtc - guessUtc;
      candidate -= diffMs;
    }

    return candidate;
  }

  breakDownMilliseconds(totalMs: number): CountdownBreakdown {
    const clamped = Math.max(0, Math.floor(totalMs));
    const totalSeconds = Math.floor(clamped / 1000);
    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    return {
      days,
      hours,
      minutes,
      seconds,
      totalMilliseconds: clamped,
    };
  }

  getCountdown(timezone?: string, nowMs = Date.now()): CountdownSnapshot {
    const tz = this.validateTimezone(timezone);
    const nowParts = this.getZonedParts(nowMs, tz);
    const currentYearStartMs = this.zonedNewYearToUtcMs(nowParts.year, tz);
    const targetYear = nowParts.year + 1;
    const targetTimeMs = this.zonedNewYearToUtcMs(targetYear, tz);

    const remainingMs = Math.max(0, targetTimeMs - nowMs);
    const yearDurationMs = Math.max(1, targetTimeMs - currentYearStartMs);
    const elapsedInYearMs = Math.max(0, nowMs - currentYearStartMs);
    const yearProgressPercent = Math.min(
      100,
      Number(((elapsedInYearMs / yearDurationMs) * 100).toFixed(4)),
    );

    const isNewYearDay = nowParts.month === 1 && nowParts.day === 1;

    return {
      timezone: tz,
      targetYear,
      serverTimeMs: nowMs,
      serverTimeIso: new Date(nowMs).toISOString(),
      targetTimeMs,
      targetTimeIso: new Date(targetTimeMs).toISOString(),
      remaining: this.breakDownMilliseconds(remainingMs),
      yearProgressPercent,
      isNewYearDay,
      celebratedYear: isNewYearDay ? nowParts.year : null,
    };
  }

  getWorldZones(referenceTimezone?: string, nowMs = Date.now()): WorldZoneSnapshot[] {
    const refTz = this.validateTimezone(referenceTimezone ?? 'UTC');
    const refYear = this.getZonedParts(nowMs, refTz).year;
    const celebratingYear = refYear + 1;

    return CURATED_WORLD_ZONES.map((zone) => {
      const parts = this.getZonedParts(nowMs, zone.timezone);
      const targetForCelebratingYearMs = this.zonedNewYearToUtcMs(celebratingYear, zone.timezone);
      const remainingMs = Math.max(0, targetForCelebratingYearMs - nowMs);
      const localTimeFormatted = new Intl.DateTimeFormat('en-US', {
        timeZone: zone.timezone,
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      }).format(new Date(nowMs));

      return {
        ...zone,
        localTimeFormatted,
        targetYear: celebratingYear,
        remainingMs,
        hasReachedMidnight: parts.year >= celebratingYear,
      };
    });
  }
}
