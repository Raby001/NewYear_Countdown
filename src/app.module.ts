import { Module } from '@nestjs/common';
import { CountdownModule } from './countdown/countdown.module';
import { WishesModule } from './wishes/wishes.module';
import { AppController } from './app.controller';

@Module({
  imports: [CountdownModule, WishesModule],
  controllers: [AppController],
})
export class AppModule {}
