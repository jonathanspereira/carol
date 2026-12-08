import { Controller, Get, Module, Param, Patch, Post, Body, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../../database/prisma.service';
import { CurrentTenant, CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { AuthUser } from '../../common/interfaces/auth-user.interface';
import { normalizePagination, buildPaginated } from '../../common/utils/pagination';
import { PricingModule } from '../pricing/pricing.module';
import { InventoryModule } from '../inventory/inventory.module';
import { CombosModule } from '../combos/combos.module';
import { OrderService } from './services/order.service';
import { CreateOrderDto, UpdateOrderStatusDto } from './dto/order.dto';

@ApiTags('orders')
@Controller('orders')
class OrdersController {
  constructor(private readonly orders: OrderService, private readonly prisma: PrismaService) {}

  @Get()
  @RequirePermissions('orders.view')
  async list(
    @CurrentTenant() companyId: string,
    @Query() q: { page?: string; pageSize?: string; search?: string; status?: string; paymentStatus?: string; source?: string; sortOrder?: string },
  ) {
    const { page, pageSize } = normalizePagination({ page: Number(q.page), pageSize: Number(q.pageSize) });
    const where = {
      companyId,
      ...(q.status ? { status: q.status as never } : {}),
      ...(q.paymentStatus ? { paymentStatus: q.paymentStatus as never } : {}),
      ...(q.source ? { source: q.source as never } : {}),
      ...(q.search
        ? {
            OR: [
              { orderNumber: { contains: q.search, mode: 'insensitive' as const } },
              { customer: { name: { contains: q.search, mode: 'insensitive' as const } } },
            ],
          }
        : {}),
    };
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

@Module({ imports: [PricingModule, InventoryModule, CombosModule], controllers: [OrdersController], providers: [OrderService], exports: [OrderService] })
export class OrdersModule {}
