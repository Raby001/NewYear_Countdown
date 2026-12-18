import { Body, Controller, Get, MessageEvent, Param, Post, Sse } from '@nestjs/common';
import { map, Observable } from 'rxjs';
import { CreateWishPayload, WISH_CATEGORIES, WishesService } from './wishes.service';

@Controller('api/wishes')
export class WishesController {
  constructor(private readonly wishesService: WishesService) {}

  @Get()
  findAll() {
    return {
      categories: WISH_CATEGORIES,
      wishes: this.wishesService.findAll(),
    };
  }

  @Post()
  create(@Body() body: CreateWishPayload) {
    return this.wishesService.create(body);
  }

  @Post(':id/cheer')
  cheer(@Param('id') id: string) {
    return this.wishesService.cheer(id);
  }

  @Sse('stream')
  streamWishes(): Observable<MessageEvent> {
    return this.wishesService.events$.pipe(
      map((event) => ({
        type: event.kind,
        data: event.wish,
      })),
    );
  }
}
