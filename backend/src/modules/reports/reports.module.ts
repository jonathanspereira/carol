import { BadRequestException, Controller, Get, Module, Query, Res } from '@nestjs/common'; import { ApiTags } from '@nestjs/swagger'; import type { Response } from 'express'; import { PrismaService } from '../../database/prisma.service'; import { CurrentTenant } from '../../common/decorators/current-user.decorator'; import { RequirePermissions } from '../../common/decorators/permissions.decorator'; import { resolveDateRange, DEFAULT_TIMEZONE } from '../../common/utils/date-range'; import { ReportsService, ReportFilters } from './reports.service';

function csv(rows: Record<string, unknown>[]): string { if (!rows.length) return ''; const h = Object.keys(rows[0]); const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`; return [h.join(','), ...rows.map((r) => h.map((k) => esc(r[k])).join(','))].join('\n'); }

@ApiTags('reports') @Controller('reports') class ReportsController { constructor(private readonly prisma: PrismaService, private readonly reports: ReportsService) {}

  private async range(companyId: string, q: ReportFilters) { const settings = await this.prisma.companySettings.findUnique({ where: { companyId }, select: { timezone: true } }); return resolveDateRange({ from: q.from, to: q.to, timezone: settings?.timezone || DEFAULT_TIMEZONE }); }

  // ---------------- existing reports (date-range corrected: gte + lt, store timezone, validation) ----------------
  @Get('sales') @RequirePermissions('reports.view') async sales(@CurrentTenant() companyId: string, @Query() q: { from?: string; to?: string; format?: string }, @Res({ passthrough: true }) res?: Response) { const range = await this.range(companyId, q); const orders = await this.prisma.order.findMany({ where: { companyId, createdAt: { gte: range.start, lt: range.end }, status: { not: 'CANCELLED' } }, orderBy: { createdAt: 'desc' } }); const rows = orders.map((o) => ({ orderNumber: o.orderNumber, createdAt: o.createdAt.toISOString(), status: o.status, paymentStatus: o.paymentStatus, subtotal: o.subtotal.toFixed(2), discount: o.discountTotal.toFixed(2), deliveryFee: o.deliveryFee.toFixed(2), total: o.total.toFixed(2), paid: o.amountPaid.toFixed(2), profit: o.profit.toFixed(2), couponCode: o.couponCode ?? '', utmSource: o.utmSource ?? '', utmCampaign: o.utmCampaign ?? '' })); if (q.format === 'csv') { if (res) { res.setHeader('Content-Type', 'text/csv; charset=utf-8'); res.setHeader('Content-Disposition', 'attachment; filename="vendas.csv"'); res.send(csv(rows)); return; } return csv(rows); } const totalRevenue = orders.reduce((a, o) => a + Number(o.total), 0); return { summary: { orderCount: orders.length, totalRevenue: totalRevenue.toFixed(2), averageOrderValue: orders.length ? (totalRevenue / orders.length).toFixed(2) : '0.00' }, rows, period: { from: range.fromLocal, to: range.toLocal, timezone: range.timezone } }; }
  @Get('products') @RequirePermissions('reports.view') async products(@CurrentTenant() companyId: string, @Query() q: { from?: string; to?: string }) { const range = await this.range(companyId, q); const items = await this.prisma.orderItem.findMany({ where: { companyId, order: { createdAt: { gte: range.start, lt: range.end }, status: { not: 'CANCELLED' } } }, select: { name: true, quantity: true, total: true, productId: true } }); const agg = new Map<string, { name: string; quantity: number; revenue: number }>(); for (const i of items) { const k = i.productId ?? i.name; const cur = agg.get(k) ?? { name: i.name, quantity: 0, revenue: 0 }; cur.quantity += Number(i.quantity); cur.revenue += Number(i.total); agg.set(k, cur); } return [...agg.values()].sort((a, b) => b.revenue - a.revenue); }
  @Get('profit-loss') @RequirePermissions('reports.view') async profitLoss(@CurrentTenant() companyId: string, @Query() q: { from?: string; to?: string }) { const range = await this.range(companyId, q); const occurredAt = { gte: range.start, lt: range.end }; const createdAt = { gte: range.start, lt: range.end }; const [revenue, expenses, payments] = await this.prisma.$transaction([this.prisma.order.aggregate({ where: { companyId, createdAt, status: { not: 'CANCELLED' } }, _sum: { total: true, costTotal: true } }), this.prisma.expense.aggregate({ where: { companyId, occurredAt }, _sum: { amount: true } }), this.prisma.payment.aggregate({ where: { companyId, createdAt, status: 'PAID' }, _sum: { amount: true, feeAmount: true } })]); const totalRevenue = Number(revenue._sum.total ?? 0); const cogs = Number(revenue._sum.costTotal ?? 0); const opex = Number(expenses._sum.amount ?? 0); const cardFees = Number(payments._sum.feeAmount ?? 0); return { totalRevenue, costOfGoodsSold: cogs, grossProfit: totalRevenue - cogs, operatingExpenses: opex, cardFees, netProfit: totalRevenue - cogs - opex - cardFees }; }
  @Get('cash') @RequirePermissions('reports.view') async cash(@CurrentTenant() companyId: string, @Query() q: { from?: string; to?: string }) { const range = await this.range(companyId, q); return this.prisma.cashSession.findMany({ where: { companyId, openedAt: { gte: range.start, lt: range.end } }, orderBy: { openedAt: 'desc' }, take: 200 }); }
  @Get('cost-breakdown') @RequirePermissions('reports.view') async costBreakdown(@CurrentTenant() companyId: string, @Query() q: { from?: string; to?: string }) {
    const range = await this.range(companyId, q);
    const orders = await this.prisma.order.findMany({
      where: { companyId, createdAt: { gte: range.start, lt: range.end }, status: { not: 'CANCELLED' } },
      include: { items: { include: { snapshot: true } }, payments: { where: { status: 'PAID' }, select: { feeAmount: true, amount: true } } },
      orderBy: { createdAt: 'desc' },
    });
    const rows: Array<Record<string, unknown>> = [];
    let missingSnapshots = 0;
    let cmv = 0, labor = 0, fixed = 0, taxes = 0, fees = 0, profit = 0, revenue = 0;
    for (const order of orders) {
      const orderFees = order.payments.reduce((sum, payment) => sum + Number(payment.feeAmount), 0);
      const itemRevenue = order.items.reduce((sum, item) => sum + Number(item.total), 0);
      const orderProfitAfterFees = Number(order.profit) - orderFees;
      profit += orderProfitAfterFees;
      for (const item of order.items) {
        const snap = item.snapshot;
        const qty = Number(item.quantity);
        const lineRevenue = Number(item.total);
        const share = itemRevenue > 0 ? lineRevenue / itemRevenue : 0;
        const itemFee = orderFees * share;
        fees += itemFee;
        revenue += lineRevenue;
        if (!snap) {
          missingSnapshots++;
          rows.push({ orderNumber: order.orderNumber, date: order.createdAt.toISOString(), product: item.name, quantity: qty, revenue: lineRevenue, paymentFees: itemFee, profit: orderProfitAfterFees * share, snapshotMissing: true });
          continue;
        }
        const itemCmv = (Number(snap.ingredientCost) + Number(snap.packagingCost)) * qty;
        const itemLabor = Number(snap.laborCost) * qty;
        const itemFixed = (Number(snap.indirectCost) + Number(snap.fixedExpenseCost)) * qty;
        const itemTax = Number(snap.taxCost) * qty;
        // Snapshot.profit is not populated by order creation; derive from the captured cost components.
        const itemProfit = orderProfitAfterFees * share;
        cmv += itemCmv; labor += itemLabor; fixed += itemFixed; taxes += itemTax;
        rows.push({ orderNumber: order.orderNumber, date: order.createdAt.toISOString(), product: item.name, quantity: qty, revenue: lineRevenue, cmv: itemCmv, labor: itemLabor, fixedExpenses: itemFixed, taxes: itemTax, paymentFees: itemFee, profit: itemProfit, snapshotMissing: false });
      }
    }
    const itemsWithSnapshot = rows.length - missingSnapshots;
    return {
      period: { from: range.fromLocal, to: range.toLocal, timezone: range.timezone },
      summary: {
        revenue, cmv, labor, fixedExpenses: fixed, taxes, paymentFees: fees,
        profit,
        profitAvailable: true,
        itemsWithSnapshot, itemsWithoutSnapshot: missingSnapshots,
        itemsTotal: rows.length,
      },
      rows,
    };
  }

  @Get('card-fees') @RequirePermissions('reports.view') async cardFees(@CurrentTenant() companyId: string, @Query() q: { from?: string; to?: string }) { const range = await this.range(companyId, q); const agg = await this.prisma.payment.aggregate({ where: { companyId, createdAt: { gte: range.start, lt: range.end }, feeAmount: { gt: 0 } }, _sum: { feeAmount: true, amount: true }, _count: true }); return { payments: agg._count, gross: Number(agg._sum.amount ?? 0).toFixed(2), totalFees: Number(agg._sum.feeAmount ?? 0).toFixed(2) }; }

  // ---------------- six-report experience ----------------
  @Get('summary') @RequirePermissions('reports.view') summary(@CurrentTenant() companyId: string, @Query() q: ReportFilters) { return this.reports.summary(companyId, q); }
  @Get('sales-details') @RequirePermissions('reports.view') salesDetails(@CurrentTenant() companyId: string, @Query() q: ReportFilters) { return this.reports.salesDetails(companyId, q); }
  @Get('coupons') @RequirePermissions('reports.view') coupons(@CurrentTenant() companyId: string, @Query() q: ReportFilters) { return this.reports.coupons(companyId, q); }
  @Get('utm') @RequirePermissions('reports.view') utm(@CurrentTenant() companyId: string, @Query() q: ReportFilters) { return this.reports.utm(companyId, q); }
  @Get('customers') @RequirePermissions('reports.view') customers(@CurrentTenant() companyId: string, @Query() q: ReportFilters) { return this.reports.customers(companyId, q); }
  @Get('history') @RequirePermissions('reports.view') async history(@CurrentTenant() companyId: string, @Query() q: Record<string, string>, @Res({ passthrough: true }) res?: Response) {
    const result = await this.reports.history(companyId, q);
    if (q.format === 'csv') { if (res) { res.setHeader('Content-Type', 'text/csv; charset=utf-8'); res.setHeader('Content-Disposition', 'attachment; filename="historico-pedidos.csv"'); res.send(csv(result.data as unknown as Record<string, unknown>[])); return; } return csv(result.data as unknown as Record<string, unknown>[]); }
    return result;
  }
}

@Module({ controllers: [ReportsController], providers: [ReportsService] }) export class ReportsModule {}
