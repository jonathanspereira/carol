import { Controller, Get, Module, Param, Patch, Body } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../../database/prisma.service';
import { CurrentTenant } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';

@ApiTags('deliveries')
@Controller('deliveries')
class DeliveriesController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @RequirePermissions('orders.view')
  list(@CurrentTenant() companyId: string) { return this.prisma.delivery.findMany({ where: { companyId }, include: { order: true }, orderBy: { createdAt: 'desc' }, take: 200 }); }

  @Patch(':id/status')
  @RequirePermissions('orders.edit')
  async setStatus(@CurrentTenant() companyId: string, @Param('id') id: string, @Body() body: { status: string }) {
    await this.prisma.delivery.findFirstOrThrow({ where: { id, companyId } });
    // Delivery status is INDEPENDENT of payment status.
    return this.prisma.delivery.update({ where: { id }, data: { status: body.status as never, deliveredAt: body.status === 'DELIVERED' ? new Date() : undefined } });
  }
}

@Module({ controllers: [DeliveriesController] })
export class DeliveriesModule {}
