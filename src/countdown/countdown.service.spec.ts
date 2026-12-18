import { BadRequestException } from '@nestjs/common';
import { CountdownService } from './countdown.service';

describe('CountdownService', () => {
  let service: CountdownService;

  beforeEach(() => {
    service = new CountdownService();
  });

  it('computes exact remaining countdown to upcoming New Year in UTC', () => {
    const nowMs = Date.UTC(2026, 11, 31, 23, 59, 50); // 10 seconds before 2027 UTC
    const snapshot = service.getCountdown('UTC', nowMs);

    expect(snapshot.targetYear).toBe(2027);
    expect(snapshot.targetTimeMs).toBe(Date.UTC(2027, 0, 1, 0, 0, 0));
    expect(snapshot.remaining).toEqual({
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 10,
      totalMilliseconds: 10000,
    });
    expect(snapshot.isNewYearDay).toBe(false);
  });

  it('computes exact New Year UTC timestamp for Asia/Phnom_Penh (UTC+7)', () => {
    // 2026-12-31 23:00:00 in Phnom Penh is 2026-12-31 16:00:00 UTC (1 hour left)
    const nowMs = Date.UTC(2026, 11, 31, 16, 0, 0);
    const snapshot = service.getCountdown('Asia/Phnom_Penh', nowMs);

    expect(snapshot.targetYear).toBe(2027);
    expect(snapshot.targetTimeMs).toBe(Date.UTC(2026, 11, 31, 17, 0, 0));
    expect(snapshot.remaining.hours).toBe(1);
    expect(snapshot.remaining.minutes).toBe(0);
    expect(snapshot.remaining.seconds).toBe(0);
  });

  it('flags New Year Day on Jan 1 and targets the next year', () => {
    const nowMs = Date.UTC(2027, 0, 1, 0, 5, 0);
    const snapshot = service.getCountdown('UTC', nowMs);

    expect(snapshot.isNewYearDay).toBe(true);
    expect(snapshot.celebratedYear).toBe(2027);
    expect(snapshot.targetYear).toBe(2028);
  });

  it('rejects invalid IANA timezones', () => {
    expect(() => service.getCountdown('Invalid/Zone')).toThrow(BadRequestException);
  });
});
