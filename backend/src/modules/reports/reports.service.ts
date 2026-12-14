import { Injectable } from '@nestjs/common';
import { formatInTimeZone } from 'date-fns-tz';
import { PrismaService } from '../../database/prisma.service';
import { addDaysLocal, localDatesInRange, resolveDateRange, ResolvedRange } from '../../common/utils/date-range';
import { money, toDecimal } from '../../common/utils/money';
import { buildPaginated, normalizePagination } from '../../common/utils/pagination';

export interface ReportFilters { from?: string; to?: string; }

function num(v: unknown): number { return Number(v ?? 0) || 0; }
function r2(v: number): string { return money(v).toFixed(2); }
function n(v: unknown): number { return num(v); }

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async timezone(companyId: string): Promise<string> { const s = await this.prisma.companySettings.findUnique({ where: { companyId }, select: { timezone: true } }); return s?.timezone || 'America/Recife'; }

  async range(companyId: string, q: ReportFilters): Promise<ResolvedRange> { return resolveDateRange({ from: q.from, to: q.to, timezone: await this.timezone(companyId) }); }

  private baseWhere(companyId: string, range: ResolvedRange, status?: { cancelled?: boolean }) { return { companyId, createdAt: { gte: range.start, lt: range.end }, ...(status?.cancelled === false ? { status: { not: 'CANCELLED' as const } } : {}) }; }

  async summary(companyId: string, q: ReportFilters) {
    const range = await this.range(companyId, q);
    const orders = await this.prisma.order.findMany({ where: { companyId, createdAt: { gte: range.start, lt: range.end } }, select: { status: true, total: true, subtotal: true, discountTotal: true, additionsTotal: true, deliveryFee: true, customerId: true, profit: true, costTotal: true } });
    const active = orders.filter((o) => o.status !== 'CANCELLED');
    const cancelledOrders = orders.filter((o) => o.status === 'CANCELLED').length;
    const completedOrders = orders.filter((o) => o.status === 'COMPLETED').length;
    const grossSales = active.reduce((a, o) => a + n(o.subtotal) + n(o.additionsTotal), 0);
    const discounts = active.reduce((a, o) => a + n(o.discountTotal), 0);
    const netSales = active.reduce((a, o) => a + n(o.total), 0);
    const orderCount = active.length;
    const averageOrderValue = orderCount ? netSales / orderCount : 0;
    const finishedInPeriod = active.filter((o) => o.status === 'DELIVERED' || o.status === 'COMPLETED');
    const periodProfit = finishedInPeriod.reduce((sum, o) => sum + n(o.profit), 0);
    const periodCost = finishedInPeriod.reduce((sum, o) => sum + n(o.costTotal), 0);
    const periodRevenue = finishedInPeriod.reduce((sum, o) => sum + n(o.total), 0);
    const allFinishedOrders = await this.prisma.order.findMany({
      where: { companyId, status: { in: ['DELIVERED', 'COMPLETED'] } },
      select: { total: true, profit: true, costTotal: true },
    });
    const accumulatedProfit = allFinishedOrders.reduce((sum, o) => sum + n(o.profit), 0);
    const accumulatedRevenue = allFinishedOrders.reduce((sum, o) => sum + n(o.total), 0);
    const accumulatedCost = allFinishedOrders.reduce((sum, o) => sum + n(o.costTotal), 0);
    const paymentBreakdown = await this.paymentBreakdown(companyId, range);
    const salesEvolution = await this.salesEvolution(companyId, range, range.fromLocal, range.toLocal);
    return {
      period: { from: range.fromLocal, to: range.toLocal, timezone: range.timezone },
      grossSales: r2(grossSales), totalSales: r2(netSales), discounts: r2(discounts), netSales: r2(netSales),
      totalOrders: orders.length, orderCount, cancelledOrders, completedOrders,
      averageOrderValue: r2(averageOrderValue), averageTicket: r2(averageOrderValue),
      periodProfit: r2(periodProfit), periodCost: r2(periodCost), periodRevenue: r2(periodRevenue),
      periodProfitMargin: periodRevenue > 0 ? r2((periodProfit / periodRevenue) * 100) : '0.00',
      accumulatedProfit: r2(accumulatedProfit), accumulatedRevenue: r2(accumulatedRevenue), accumulatedCost: r2(accumulatedCost),
      accumulatedProfitMargin: accumulatedRevenue > 0 ? r2((accumulatedProfit / accumulatedRevenue) * 100) : '0.00',
      accumulatedOrders: allFinishedOrders.length,
      paymentBreakdown, paymentMethods: paymentBreakdown, salesEvolution,
    };
  }

  private async paymentBreakdown(companyId: string, range: ResolvedRange) {
    const payments = await this.prisma.payment.findMany({ where: { companyId, order: { createdAt: { gte: range.start, lt: range.end }, status: { not: 'CANCELLED' } } }, select: { method: true, amount: true, feeAmount: true, netAmount: true, orderId: true, status: true } });
    const agg = new Map<string, { method: string; paymentCount: number; totalAmount: number; feeAmount: number; netAmount: number; orderIds: Set<string> }>();
    for (const p of payments) { const k = p.method; const cur = agg.get(k) ?? { method: k, paymentCount: 0, totalAmount: 0, feeAmount: 0, netAmount: 0, orderIds: new Set<string>() }; cur.paymentCount++; cur.totalAmount += n(p.amount); cur.feeAmount += n(p.feeAmount); cur.netAmount += n(p.netAmount); cur.orderIds.add(p.orderId); agg.set(k, cur); }
    return [...agg.values()].map((a) => ({ method: a.method, count: a.paymentCount, paymentCount: a.paymentCount, orderCount: a.orderIds.size, totalAmount: r2(a.totalAmount), amount: r2(a.totalAmount), feeAmount: r2(a.feeAmount), netAmount: r2(a.netAmount), percentage: null })).sort((a, b) => num(b.totalAmount) - num(a.totalAmount));
  }

  /** Per-order-payment breakdown by createdAt of order. */
  async paymentBreakdownForOrders(companyId: string, range: ResolvedRange) { return this.paymentBreakdown(companyId, range); }

  private async salesEvolution(companyId: string, range: ResolvedRange, fromLocal: string, toLocal: string) {
    const orders = await this.prisma.order.findMany({ where: { companyId, createdAt: { gte: range.start, lt: range.end }, status: { not: 'CANCELLED' } }, select: { createdAt: true, total: true, discountTotal: true, subtotal: true, additionsTotal: true } });
    const byDay = new Map<string, { date: string; orders: number; revenue: number; discounts: number; grossSales: number }>();
    for (const d of localDatesInRange(fromLocal, toLocal)) byDay.set(d, { date: d, orders: 0, revenue: 0, discounts: 0, grossSales: 0 });
    for (const o of orders) { if (!o.createdAt || Number.isNaN(new Date(o.createdAt).getTime())) continue; const key = formatInTimeZone(o.createdAt, range.timezone, 'yyyy-MM-dd'); const cur = byDay.get(key); if (!cur) continue; cur.orders++; cur.revenue += n(o.total); cur.discounts += n(o.discountTotal); cur.grossSales += n(o.subtotal) + n(o.additionsTotal); }
    return [...byDay.values()].map((d) => ({ ...d, revenue: r2(d.revenue), discounts: r2(d.discounts), grossSales: r2(d.grossSales), netSales: r2(d.revenue) }));
  }

  async salesDetails(companyId: string, q: ReportFilters) {
    const range = await this.range(companyId, q);
    const orders = await this.prisma.order.findMany({ where: { companyId, createdAt: { gte: range.start, lt: range.end }, status: { not: 'CANCELLED' } }, select: { total: true, subtotal: true, discountTotal: true, additionsTotal: true, deliveryFee: true } });
    const active = orders;
    const grossSales = active.reduce((a, o) => a + n(o.subtotal) + n(o.additionsTotal), 0);
    const discounts = active.reduce((a, o) => a + n(o.discountTotal), 0);
    const netSales = active.reduce((a, o) => a + n(o.total), 0);
    const orderCount = active.length;
    const averageTicket = orderCount ? netSales / orderCount : 0;
    const [ordersByDay, ordersByProduct, ordersByCategory, salesByPaymentMethod, salesEvolution] = await Promise.all([
      this.salesEvolution(companyId, range, range.fromLocal, range.toLocal).then((d) => d.map((x) => ({ day: x.date, ...x }))),
      this.ordersByProduct(companyId, range),
      this.ordersByCategory(companyId, range),
      this.paymentBreakdown(companyId, range),
      this.salesEvolution(companyId, range, range.fromLocal, range.toLocal),
    ]);
    return { period: { from: range.fromLocal, to: range.toLocal, timezone: range.timezone }, grossSales: r2(grossSales), discounts: r2(discounts), netSales: r2(netSales), orderCount, averageTicket: r2(averageTicket), ordersByDay, ordersByProduct, salesByProduct: ordersByProduct, ordersByCategory, salesByCategory: ordersByCategory, salesByPaymentMethod, paymentBreakdown: salesByPaymentMethod, salesEvolution };
  }

  private async ordersByProduct(companyId: string, range: ResolvedRange) {
    const items = await this.prisma.orderItem.findMany({ where: { companyId, order: { createdAt: { gte: range.start, lt: range.end }, status: { not: 'CANCELLED' } } }, select: { name: true, quantity: true, total: true, discount: true, productId: true, comboId: true, product: { select: { name: true } }, combo: { select: { name: true } } } });
    const agg = new Map<string, { name: string; quantity: number; revenue: number; discount: number; orders: Set<string>; kind: string }>(); // orders unknown id; keep simple
    for (const i of items) { const k = i.productId ?? i.comboId ?? i.name; const cur = agg.get(k) ?? { name: i.product?.name ?? i.combo?.name ?? i.name, quantity: 0, revenue: 0, discount: 0, orders: new Set<string>(), kind: i.comboId ? 'COMBO' : 'PRODUCT' }; cur.quantity += n(i.quantity); cur.revenue += n(i.total); cur.discount += n(i.discount); agg.set(k, cur); }
    return [...agg.values()].map((a) => ({ name: a.name, productName: a.name, quantity: a.quantity, revenue: r2(a.revenue), total: r2(a.revenue), discount: r2(a.discount), kind: a.kind })).sort((a, b) => num(b.revenue) - num(a.revenue));
  }

  private async ordersByCategory(companyId: string, range: ResolvedRange) {
    const items = await this.prisma.orderItem.findMany({ where: { companyId, order: { createdAt: { gte: range.start, lt: range.end }, status: { not: 'CANCELLED' } } }, select: { name: true, quantity: true, total: true, productId: true, comboId: true, product: { select: { category: { select: { name: true } } } } } });
    const agg = new Map<string, { category: string; quantity: number; revenue: number }>();
    for (const i of items) { const k = i.product?.category?.name ?? (i.comboId ? 'Combos' : 'Sem categoria'); const cur = agg.get(k) ?? { category: k, quantity: 0, revenue: 0 }; cur.quantity += n(i.quantity); cur.revenue += n(i.total); agg.set(k, cur); }
    return [...agg.values()].map((a) => ({ category: a.category, name: a.category, quantity: a.quantity, revenue: r2(a.revenue), total: r2(a.revenue) })).sort((a, b) => num(b.revenue) - num(a.revenue));
  }

  async coupons(companyId: string, q: ReportFilters) {
    const range = await this.range(companyId, q);
    const orders = await this.prisma.order.findMany({ where: { companyId, createdAt: { gte: range.start, lt: range.end }, status: { not: 'CANCELLED' }, couponCode: { not: null } }, select: { couponCode: true, couponId: true, total: true, discountTotal: true, couponDiscountAmount: true } });
    const agg = new Map<string, { couponCode: string; ordersUsingCoupon: number; totalDiscounts: number; revenueGenerated: number; couponId: string | null }>();
    for (const o of orders) { if (!o.couponCode?.trim()) continue; const code = o.couponCode.trim(); const cur = agg.get(code) ?? { couponCode: code, ordersUsingCoupon: 0, totalDiscounts: 0, revenueGenerated: 0, couponId: o.couponId ?? null }; cur.ordersUsingCoupon++; cur.totalDiscounts += n(o.couponDiscountAmount); cur.revenueGenerated += n(o.total); if (!cur.couponId) cur.couponId = o.couponId ?? null; agg.set(code, cur); }
    const rows = [...agg.values()].map((a) => ({ couponCode: a.couponCode, code: a.couponCode, couponId: a.couponId, uses: a.ordersUsingCoupon, usageCount: a.ordersUsingCoupon, ordersUsingCoupons: a.ordersUsingCoupon, ordersUsingCoupon: a.ordersUsingCoupon, numberOfUses: a.ordersUsingCoupon, totalDiscounts: r2(a.totalDiscounts), discountTotal: r2(a.totalDiscounts), revenueGenerated: r2(a.revenueGenerated), salesGenerated: r2(a.revenueGenerated), revenue: r2(a.revenueGenerated), ordersAssociated: a.ordersUsingCoupon, orderCount: a.ordersUsingCoupon })).sort((a, b) => num(b.revenueGenerated) - num(a.revenueGenerated));
    return { period: { from: range.fromLocal, to: range.toLocal, timezone: range.timezone }, totalOrdersWithCoupon: orders.length, ordersUsingCoupons: orders.length, totalDiscounts: r2(orders.reduce((a, o) => a + n(o.couponDiscountAmount), 0)), revenueGenerated: r2(orders.reduce((a, o) => a + n(o.total), 0)), coupons: rows, rows };
  }

  async utm(companyId: string, q: ReportFilters) {
    const range = await this.range(companyId, q);
    const orders = await this.prisma.order.findMany({ where: { companyId, createdAt: { gte: range.start, lt: range.end }, status: { not: 'CANCELLED' } }, select: { total: true, discountTotal: true, utmSource: true, utmMedium: true, utmCampaign: true, utmContent: true, utmTerm: true } });
    const bySource = this.groupAttr(orders, (o) => o.utmSource);
    const salesByMedium = this.groupAttr(orders, (o) => o.utmMedium);
    const salesByCampaign = this.groupAttr(orders, (o) => o.utmCampaign);
    const ordersBySource = bySource.map((a) => ({ source: a.key, orders: a.orders, orderCount: a.orders }));
    const revenueBySource = bySource.map((a) => ({ source: a.key, revenue: a.revenue, total: a.revenue, orders: a.orders }));
    const campaignPerformance = salesByCampaign.map((a) => ({ campaign: a.key, revenue: a.revenue, orders: a.orders, discounts: a.discounts }));
    const attributed = orders.filter((o) => o.utmSource || o.utmMedium || o.utmCampaign || o.utmContent || o.utmTerm);
    const unattributed = orders.filter((o) => !(o.utmSource || o.utmMedium || o.utmCampaign || o.utmContent || o.utmTerm));
    return {
      period: { from: range.fromLocal, to: range.toLocal, timezone: range.timezone },
      ordersBySource, salesBySource: revenueBySource, revenueBySource, campaignPerformance, salesByMedium, salesByCampaign,
      revenueAttributed: r2(attributed.reduce((a, o) => a + n(o.total), 0)), attributedRevenue: r2(attributed.reduce((a, o) => a + n(o.total), 0)),
      unattributedOrders: unattributed.length, unattributedRevenue: r2(unattributed.reduce((a, o) => a + n(o.total), 0)),
      conversionMetricsSupported: false, conversion: null, // no reliable session/visit data persisted; nothing fabricated
      totals: { orders: orders.length, revenue: r2(orders.reduce((a, o) => a + n(o.total), 0)) },
    };
  }

  private groupAttr(orders: Array<{ total: unknown; discountTotal: unknown; utmSource?: string | null; utmMedium?: string | null; utmCampaign?: string | null }>, pick: (o: { utmSource?: string | null; utmMedium?: string | null; utmCampaign?: string | null }) => string | null | undefined) {
    const agg = new Map<string, { key: string; orders: number; revenue: number; discounts: number }>();
    for (const o of orders) { const k = (pick(o) ?? '').trim() || 'unattributed'; const cur = agg.get(k) ?? { key: k, orders: 0, revenue: 0, discounts: 0 }; cur.orders++; cur.revenue += n(o.total); cur.discounts += n(o.discountTotal); agg.set(k, cur); }
    return [...agg.values()].map((a) => ({ ...a, revenue: r2(a.revenue), discounts: r2(a.discounts) })).sort((a, b) => num(b.revenue) - num(a.revenue));
  }

  async customers(companyId: string, q: ReportFilters) {
    const range = await this.range(companyId, q);
    const orders = await this.prisma.order.findMany({ where: { companyId, createdAt: { gte: range.start, lt: range.end }, status: { not: 'CANCELLED' } }, select: { customerId: true, total: true, createdAt: true, customer: { select: { name: true } } } });
    const agg = new Map<string, { customerId: string | null; customerName: string; orders: number; totalSpent: number; lastPurchase: Date | null; firstPurchase: Date | null }>();
    for (const o of orders) { const k = o.customerId ?? 'anonymous'; const cur = agg.get(k) ?? { customerId: o.customerId, customerName: o.customer?.name ?? 'Balcão', orders: 0, totalSpent: 0, lastPurchase: null, firstPurchase: null }; cur.orders++; cur.totalSpent += n(o.total); if (!cur.lastPurchase || o.createdAt > cur.lastPurchase) cur.lastPurchase = o.createdAt; if (!cur.firstPurchase || o.createdAt < cur.firstPurchase) cur.firstPurchase = o.createdAt; agg.set(k, cur); }
    const rows = [...agg.values()].map((a) => { const averageTicket = a.orders ? a.totalSpent / a.orders : 0; return { customerId: a.customerId, customerName: a.customerName, name: a.customerName, orders: a.orders, orderCount: a.orders, purchasesInPeriod: a.orders, totalSpent: r2(a.totalSpent), revenue: r2(a.totalSpent), averageTicket: r2(averageTicket), lastPurchase: a.lastPurchase?.toISOString() ?? null, lastPurchaseAt: a.lastPurchase?.toISOString() ?? null, purchaseFrequency: a.orders, frequency: a.orders, isRepeatCustomer: a.orders > 1 }; }).sort((a, b) => num(b.totalSpent) - num(a.totalSpent));
    return { period: { from: range.fromLocal, to: range.toLocal, timezone: range.timezone }, customers: rows, rows, totalCustomers: rows.length, repeatCustomers: rows.filter((r) => r.orders > 1).length };
  }

  async history(companyId: string, q: ReportFilters & { page?: string; pageSize?: string; search?: string; status?: string; source?: string; orderType?: string; paymentMethod?: string; sort?: string; sortOrder?: string }) {
    const range = await this.range(companyId, q);
    const { page, pageSize } = normalizePagination({ page: Number(q.page), pageSize: Number(q.pageSize) });
    const search = (q.search ?? '').trim();
    const where = {
      companyId, createdAt: { gte: range.start, lt: range.end },
      ...(q.status && q.status !== 'ALL' ? { status: q.status as never } : {}),
      ...(q.source && q.source !== 'ALL' ? { source: q.source as never } : {}),
      ...(q.orderType && q.orderType !== 'ALL' ? { orderType: q.orderType as never } : {}),
      ...(q.paymentMethod && q.paymentMethod !== 'ALL' ? { payments: { some: { method: q.paymentMethod as never } } } : {}),
      ...(search ? { OR: [{ orderNumber: { contains: search, mode: 'insensitive' as const } }, { customer: { name: { contains: search, mode: 'insensitive' as const } } }] } : {}),
    };
    const sortField = q.sort === 'total' || q.sort === 'orderNumber' || q.sort === 'createdAt' ? q.sort : 'createdAt';
    const orderBy = { [sortField]: q.sortOrder === 'asc' ? 'asc' : 'desc' };
    const [data, total] = await this.prisma.$transaction([
      this.prisma.order.findMany({ where, skip: (page - 1) * pageSize, take: pageSize, orderBy, include: { customer: { select: { name: true, phone: true } }, payments: { select: { method: true, amount: true, status: true } }, _count: { select: { items: true } } } }),
      this.prisma.order.count({ where }),
    ]);
    const rows = data.map((o) => ({ id: o.id, orderNumber: o.orderNumber, customerName: o.customer?.name ?? 'Balcão', customer: o.customer?.name ?? 'Balcão', customerPhone: o.customer?.phone ?? null, createdAt: o.createdAt.toISOString(), dateTime: o.createdAt.toISOString(), source: o.source, orderSource: o.source, fulfillmentType: o.orderType, orderType: o.orderType, deliveryType: o.orderType, paymentMethod: [...new Set(o.payments.map((p) => p.method))].join(', ') || '—', paymentMethods: [...new Set(o.payments.map((p) => p.method))], total: o.total.toFixed(2), amount: o.total.toFixed(2), status: o.status, paymentStatus: o.paymentStatus, itemsCount: o._count.items }));
    return { ...buildPaginated(rows, total, page, pageSize), period: { from: range.fromLocal, to: range.toLocal, timezone: range.timezone }, filters: { search, status: q.status ?? 'ALL', source: q.source ?? 'ALL', orderType: q.orderType ?? 'ALL', paymentMethod: q.paymentMethod ?? 'ALL' } };
  }
}
