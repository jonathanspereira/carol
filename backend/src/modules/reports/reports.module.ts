import { Controller, Get, Module, Query, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { PrismaService } from '../../database/prisma.service';
import { CurrentTenant } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';

function range(from?: string, to?: string) {
  return { gte: from ? new Date(from) : new Date(Date.now() - 30 * 86400000), lte: to ? new Date(to) : new Date() };
}
function csv(rows: Record<string, unknown>[]): string {
  if (!rows.length) return '';
  const headers = Object.keys(rows[0]);
  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  return [headers.join(','), ...rows.map((r) => headers.map((h) => esc(r[h])).join(','))].join('\n');
}

@ApiTags('reports')
@Controller('reports')
class ReportsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('sales')
  @RequirePermissions('reports.view')
  async sales(@CurrentTenant() companyId: string, @Query() q: { from?: string; to?: string; format?: string }, @Res({ passthrough: true }) res?: Response) {
    const createdAt = range(q.from, q.to);
    const orders = await this.prisma.order.findMany({ where: { companyId, createdAt, status: { not: 'CANCELLED' } }, orderBy: { createdAt: 'desc' } });
    const rows = orders.map((o) => ({ orderNumber: o.orderNumber, createdAt: o.createdAt.toISOString(), status: o.status, paymentStatus: o.paymentStatus, subtotal: o.subtotal.toFixed(2), discount: o.discountTotal.toFixed(2), deliveryFee: o.deliveryFee.toFixed(2), total: o.total.toFixed(2), paid: o.amountPaid.toFixed(2), profit: o.profit.toFixed(2) }));
    if (q.format === 'csv') { res?.setHeader('Content-Type', 'text/csv; charset=utf-8'); res?.setHeader('Content-Disposition', 'attachment; filename="vendas.csv"'); return csv(rows); }
    const totalRevenue = orders.reduce((a, o) => a + Number(o.total), 0);
    return { summary: { orderCount: orders.length, totalRevenue: totalRevenue.toFixed(2), averageOrderValue: orders.length ? (totalRevenue / orders.length).toFixed(2) : '0.00' }, rows };
  }

  @Get('products')
  @RequirePermissions('reports.view')
  async products(@CurrentTenant() companyId: string, @Query() q: { from?: string; to?: string }) {
    const createdAt = range(q.from, q.to);
    const items = await this.prisma.orderItem.findMany({ where: { companyId, order: { createdAt, status: { not: 'CANCELLED' } } }, select: { name: true, quantity: true, total: true, productId: true } });
    const agg = new Map<string, { name: string; quantity: number; revenue: number }>();
    for (const i of items) { const k = i.productId ?? i.name; const cur = agg.get(k) ?? { name: i.name, quantity: 0, revenue: 0 }; cur.quantity += Number(i.quantity); cur.revenue += Number(i.total); agg.set(k, cur); }
    return [...agg.values()].sort((a, b) => b.revenue - a.revenue);
  }

  @Get('profit-loss')
  @RequirePermissions('reports.view')
  async profitLoss(@CurrentTenant() companyId: string, @Query() q: { from?: string; to?: string }) {
    const occurredAt = range(q.from, q.to);
    const createdAt = range(q.from, q.to);
    const [revenue, expenses, payments] = await this.prisma.$transaction([
      this.prisma.order.aggregate({ where: { companyId, createdAt, status: { not: 'CANCELLED' } }, _sum: { total: true, costTotal: true } }),
      this.prisma.expense.aggregate({ where: { companyId, occurredAt }, _sum: { amount: true } }),
      this.prisma.payment.aggregate({ where: { companyId, createdAt, status: 'PAID' }, _sum: { amount: true, feeAmount: true } })
    ]);
    const totalRevenue = Number(revenue._sum.total ?? 0);
    const cogs = Number(revenue._sum.costTotal ?? 0);
    const opex = Number(expenses._sum.amount ?? 0);
    const cardFees = Number(payments._sum.feeAmount ?? 0);
    return { totalRevenue, costOfGoodsSold: cogs, grossProfit: totalRevenue - cogs, operatingExpenses: opex, cardFees, netProfit: totalRevenue - cogs - opex - cardFees };
  }

  @Get('cash')
  @RequirePermissions('reports.view')
  cash(@CurrentTenant() companyId: string, @Query() q: { from?: string; to?: string }) {
    return this.prisma.cashSession.findMany({ where: { companyId, openedAt: range(q.from, q.to) }, orderBy: { openedAt: 'desc' }, take: 200 });
  }

  @Get('card-fees')
  @RequirePermissions('reports.view')
  async cardFees(@CurrentTenant() companyId: string, @Query() q: { from?: string; to?: string }) {
    const agg = await this.prisma.payment.aggregate({ where: { companyId, createdAt: range(q.from, q.to), feeAmount: { gt: 0 } }, _sum: { feeAmount: true, amount: true }, _count: true });
    return { payments: agg._count, gross: Number(agg._sum.amount ?? 0).toFixed(2), totalFees: Number(agg._sum.feeAmount ?? 0).toFixed(2) };
  }
}

@Module({ controllers: [ReportsController] })
export class ReportsModule {}
