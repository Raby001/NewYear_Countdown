import { Controller, Get } from '@nestjs/common';

@Controller('api')
export class AppController {
  @Get('health')
  getHealth() {
    return {
      status: 'ok',
      service: 'new-year-countdown-backend',
      serverTimeIso: new Date().toISOString(),
    };
  }
}
