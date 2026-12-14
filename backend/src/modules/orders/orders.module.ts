import { Controller, Get, Module, Param, Patch, Post, Body, Query, Req, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { CurrentTenant, CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { AuthUser } from '../../common/interfaces/auth-user.interface';
import { normalizePagination, buildPaginated } from '../../common/utils/pagination';
import { PricingModule } from '../pricing/pricing.module';
import { InventoryModule } from '../inventory/inventory.module';
import { CombosModule } from '../combos/combos.module';
import { OrderService } from './services/order.service';
import { OrderEventsService } from './services/order-events.service';
import type { Request, Response } from 'express';
import { CreateOrderDto, UpdateOrderStatusDto } from './dto/order.dto';

function startOfLocalDay(timezone: string, now = new Date()): Date {
  const dateParts = new Intl.DateTimeFormat('en-US', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  const part = (type: string) => dateParts.find((p) => p.type === type)?.value ?? '0';
  const midnightUtc = Date.UTC(Number(part('year')), Number(part('month')) - 1, Number(part('day')));
  const localParts = new Intl.DateTimeFormat('en-US', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(midnightUtc));
  const value = (type: string) => Number(localParts.find((p) => p.type === type)?.value ?? 0);
  const representedAsUtc = Date.UTC(value('year'), value('month') - 1, value('day'), value('hour'), value('minute'), value('second'));
  return new Date(midnightUtc - (representedAsUtc - midnightUtc));
}

@ApiTags('orders')
@Controller('orders')
export class OrdersController {
  constructor(private readonly orders: OrderService, private readonly prisma: PrismaService, private readonly events: OrderEventsService) {}

  /** Server-Sent Events stream for new-order events; scoped to verified companyId. */
  @Get('stream')
  @RequirePermissions('orders.view')
  stream(@CurrentTenant() companyId: string, @Req() req: Request, @Res() res: Response): void {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();
    res.write(': connected\n\n');
    const send = (name: string, data: unknown, id?: string): void => { try { if (id) res.write(`id: ${id}\n`); res.write(`event: ${name}\n`); res.write(`data: ${JSON.stringify(data)}\n\n`); } catch { /* closed */ } };
    const unsubscribe = this.events.subscribe(companyId, (evt) => { send(evt.event, evt, evt.eventId); });
    const hb = setInterval(() => { try { res.write(': ping\n\n'); } catch { /* closed */ } }, 25000);
    hb.unref?.();
    req.on('close', () => { unsubscribe(); clearInterval(hb); });
  }

  @Get()
  @RequirePermissions('orders.view')
  async list(
    @CurrentTenant() companyId: string,
    @Query() q: { page?: string; pageSize?: string; search?: string; status?: string; paymentStatus?: string; source?: string; sortOrder?: string; view?: 'today' | 'pending' | 'history' | 'cancelled' },
  ) {
    const { page, pageSize } = normalizePagination({ page: Number(q.page), pageSize: Number(q.pageSize) });
    const where: Prisma.OrderWhereInput = {
      companyId,
      ...(q.status ? { status: q.status as never } : {}),
      ...(q.paymentStatus ? { paymentStatus: q.paymentStatus as never } : {}),
      ...(q.source ? { source: q.source as never } : {}),
      ...(q.search ? { OR: [
        { orderNumber: { contains: q.search, mode: 'insensitive' as const } },
        { customer: { name: { contains: q.search, mode: 'insensitive' as const } } },
      ] } : {}),
    };
    if (q.view) {
      const companySettings = await this.prisma.companySettings.findUnique({ where: { companyId }, select: { timezone: true } });
      const dayStart = startOfLocalDay(companySettings?.timezone || 'America/Recife');
      if (q.view === 'today') { where.createdAt = { gte: dayStart }; where.status = { not: 'CANCELLED' }; }
      else if (q.view === 'pending') {
        // Include every previous-day order with no confirmed payment, even if
        // a legacy/retroactive record has an inconsistent paymentStatus value.
        // Partially paid orders remain here through their computed status.
        where.createdAt = { lt: dayStart };
        where.status = { not: 'CANCELLED' };
        where.OR = [
          { paymentStatus: { in: ['PENDING', 'PARTIALLY_PAID'] } },
          { payments: { none: { status: { in: ['PAID', 'PARTIALLY_REFUNDED', 'REFUNDED'] } } } },
        ];
      }
      else if (q.view === 'history') {
        where.createdAt = { lt: dayStart };
        where.status = { in: ['DELIVERED', 'COMPLETED'] };
        // Only orders with a confirmed payment belong in the historical archive.
        // An unpaid legacy/retroactive order must stay in Pendências.
        where.paymentStatus = { notIn: ['PENDING', 'PARTIALLY_PAID'] };
        where.payments = { some: { status: { in: ['PAID', 'PARTIALLY_REFUNDED', 'REFUNDED'] } } };
      }
      else if (q.view === 'cancelled') { where.status = 'CANCELLED'; }
    }
    const [data, total] = await this.prisma.$transaction([
      this.prisma.order.findMany({
        where,
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: { createdAt: q.sortOrder === 'asc' ? 'asc' : 'desc' },
        include: {
          customer: true,
          payments: { select: { method: true, amount: true, status: true, changeFor: true } },
          delivery: { select: { status: true, addressJson: true } },
          items: { select: { id: true, name: true, quantity: true, total: true, unitPrice: true, customizationJson: true, halfAndHalf: true } },
          _count: { select: { items: true, payments: true } },
        },
      }),
      this.prisma.order.count({ where }),
    ]);
    return buildPaginated(data, total, page, pageSize);
  }

  @Get(':id')
  @RequirePermissions('orders.view')
  get(@CurrentTenant() companyId: string, @Param('id') id: string) {
    return this.orders.get(companyId, id);
  }

  @Post()
  @RequirePermissions('orders.create')
  create(@CurrentTenant() companyId: string, @CurrentUser() user: AuthUser, @Body() dto: CreateOrderDto) {
    return this.orders.create(companyId, user.userId, dto);
  }

  @Post(':id/coupon/quote')
  @RequirePermissions('orders.edit')
  quoteCoupon(@CurrentTenant() companyId: string, @Param('id') id: string, @Body() body: { couponCode?: string }) {
    return this.orders.quoteCoupon(companyId, id, body?.couponCode ?? '');
  }

  @Patch(':id')
  @RequirePermissions('orders.edit')
  update(
    @CurrentTenant() companyId: string,
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: Partial<CreateOrderDto>,
  ) {
    return this.orders.updateOrder(companyId, user.userId, id, dto);
  }

  @Patch(':id/status')
  @RequirePermissions('orders.edit')
  setStatus(
    @CurrentTenant() companyId: string,
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateOrderStatusDto,
  ) {
    return this.orders.setStatus(companyId, user.userId, id, dto.status);
  }

  @Post(':id/cancel')
  @RequirePermissions('orders.cancel')
  cancel(
    @CurrentTenant() companyId: string,
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: { reason?: string },
  ) {
    return this.orders.setStatus(companyId, user.userId, id, 'CANCELLED').then(async (r) => {
      if (body?.reason) await this.prisma.order.update({ where: { id }, data: { cancellationReason: body.reason } });
      return r;
    });
  }

  @Post(':id/duplicate')
  @RequirePermissions('orders.create')
  duplicate(@CurrentTenant() companyId: string, @CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.orders.duplicate(companyId, user.userId, id);
  }
}

@Module({ imports: [PricingModule, InventoryModule, CombosModule], controllers: [OrdersController], providers: [OrderService, OrderEventsService], exports: [OrderService, OrderEventsService] })
export class OrdersModule {}
