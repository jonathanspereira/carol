import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Req } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { Public } from '../../common/decorators/public.decorator';
import { SkipCsrf } from '../../common/decorators/csrf.decorator';
import { PublicCreateOrderDto, PublicQuoteDto } from './dto/public-menu.dto';
import { PublicCatalogService } from './services/public-catalog.service';
import { PublicOrderService } from './services/public-order.service';

@ApiTags('public')
@Public()
@SkipCsrf() // truly public checkout; protect via rate-limit + backend validation, not CSRF session
@Controller('public')
export class PublicMenuController {
  constructor(
    private readonly catalog: PublicCatalogService,
    private readonly publicOrders: PublicOrderService,
  ) {}

  @Get('menus/:slug')
  getMenu(@Param('slug') slug: string) {
    return this.catalog.getPublicMenu(slug);
  }

  @Get('menus/:slug/products/:productId')
  getProduct(@Param('slug') slug: string, @Param('productId') productId: string) {
    return this.catalog.getPublicProduct(slug, productId);
  }

  @Post('menus/:slug/quote')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 60, ttl: 60000 } })
  quote(@Param('slug') slug: string, @Body() dto: PublicQuoteDto) {
    return this.catalog.quoteCart(slug, dto);
  }

  @Post('menus/:slug/orders')
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  createOrder(@Param('slug') slug: string, @Body() dto: PublicCreateOrderDto, @Req() req: Request) {
    return this.publicOrders.createPublicOrder(slug, dto, req.ip);
  }

  @Get('orders/:trackingToken')
  trackOrder(@Param('trackingToken') trackingToken: string) {
    return this.publicOrders.getOrderTracking(trackingToken);
  }
}
