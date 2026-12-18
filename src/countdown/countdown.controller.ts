import { Controller, Get, MessageEvent, Query, Sse } from '@nestjs/common';
import { interval, map, Observable, startWith } from 'rxjs';
import { CountdownService } from './countdown.service';

@Controller('api/countdown')
export class CountdownController {
  constructor(private readonly countdownService: CountdownService) {}

  @Get()
  getCountdown(@Query('tz') tz?: string) {
    return this.countdownService.getCountdown(tz);
  }

  @Get('world')
  getWorldZones(@Query('tz') tz?: string) {
    return {
      serverTimeMs: Date.now(),
      zones: this.countdownService.getWorldZones(tz),
    };
  }

  @Sse('stream')
  streamCountdown(@Query('tz') tz?: string): Observable<MessageEvent> {
    const validatedTz = this.countdownService.validateTimezone(tz);
    return interval(5000).pipe(
      startWith(0),
      map(() => ({
        type: 'sync',
        data: this.countdownService.getCountdown(validatedTz),
      })),
    );
  }
}
