"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ReportsModule = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const prisma_service_1 = require("../../database/prisma.service");
const current_user_decorator_1 = require("../../common/decorators/current-user.decorator");
const permissions_decorator_1 = require("../../common/decorators/permissions.decorator");
function range(from, to) { return { gte: from ? new Date(from) : new Date(Date.now() - 30 * 86400000), lte: to ? new Date(to) : new Date() }; }
function csv(rows) { if (!rows.length)
    return ''; const h = Object.keys(rows[0]); const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`; return [h.join(','), ...rows.map((r) => h.map((k) => esc(r[k])).join(','))].join('\n'); }
let ReportsController = class ReportsController {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async sales(companyId, q, res) { const orders = await this.prisma.order.findMany({ where: { companyId, createdAt: range(q.from, q.to), status: { not: 'CANCELLED' } }, orderBy: { createdAt: 'desc' } }); const rows = orders.map((o) => ({ orderNumber: o.orderNumber, createdAt: o.createdAt.toISOString(), status: o.status, paymentStatus: o.paymentStatus, subtotal: o.subtotal.toFixed(2), discount: o.discountTotal.toFixed(2), deliveryFee: o.deliveryFee.toFixed(2), total: o.total.toFixed(2), paid: o.amountPaid.toFixed(2), profit: o.profit.toFixed(2) })); if (q.format === 'csv') {
        res?.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res?.setHeader('Content-Disposition', 'attachment; filename="vendas.csv"');
        return csv(rows);
    } const totalRevenue = orders.reduce((a, o) => a + Number(o.total), 0); return { summary: { orderCount: orders.length, totalRevenue: totalRevenue.toFixed(2), averageOrderValue: orders.length ? (totalRevenue / orders.length).toFixed(2) : '0.00' }, rows }; }
    async products(companyId, q) { const items = await this.prisma.orderItem.findMany({ where: { companyId, order: { createdAt: range(q.from, q.to), status: { not: 'CANCELLED' } } }, select: { name: true, quantity: true, total: true, productId: true } }); const agg = new Map(); for (const i of items) {
        const k = i.productId ?? i.name;
        const cur = agg.get(k) ?? { name: i.name, quantity: 0, revenue: 0 };
        cur.quantity += Number(i.quantity);
        cur.revenue += Number(i.total);
        agg.set(k, cur);
    } return [...agg.values()].sort((a, b) => b.revenue - a.revenue); }
    async profitLoss(companyId, q) { const occurredAt = range(q.from, q.to); const createdAt = range(q.from, q.to); const [revenue, expenses, payments] = await this.prisma.$transaction([this.prisma.order.aggregate({ where: { companyId, createdAt, status: { not: 'CANCELLED' } }, _sum: { total: true, costTotal: true } }), this.prisma.expense.aggregate({ where: { companyId, occurredAt }, _sum: { amount: true } }), this.prisma.payment.aggregate({ where: { companyId, createdAt, status: 'PAID' }, _sum: { amount: true, feeAmount: true } })]); const totalRevenue = Number(revenue._sum.total ?? 0); const cogs = Number(revenue._sum.costTotal ?? 0); const opex = Number(expenses._sum.amount ?? 0); const cardFees = Number(payments._sum.feeAmount ?? 0); return { totalRevenue, costOfGoodsSold: cogs, grossProfit: totalRevenue - cogs, operatingExpenses: opex, cardFees, netProfit: totalRevenue - cogs - opex - cardFees }; }
    cash(companyId, q) { return this.prisma.cashSession.findMany({ where: { companyId, openedAt: range(q.from, q.to) }, orderBy: { openedAt: 'desc' }, take: 200 }); }
    async cardFees(companyId, q) { const agg = await this.prisma.payment.aggregate({ where: { companyId, createdAt: range(q.from, q.to), feeAmount: { gt: 0 } }, _sum: { feeAmount: true, amount: true }, _count: true }); return { payments: agg._count, gross: Number(agg._sum.amount ?? 0).toFixed(2), totalFees: Number(agg._sum.feeAmount ?? 0).toFixed(2) }; }
};
__decorate([
    (0, common_1.Get)('sales'),
    (0, permissions_decorator_1.RequirePermissions)('reports.view'),
    __param(0, (0, current_user_decorator_1.CurrentTenant)()),
    __param(1, (0, common_1.Query)()),
    __param(2, (0, common_1.Res)({ passthrough: true })),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object]),
    __metadata("design:returntype", Promise)
], ReportsController.prototype, "sales", null);
__decorate([
    (0, common_1.Get)('products'),
    (0, permissions_decorator_1.RequirePermissions)('reports.view'),
    __param(0, (0, current_user_decorator_1.CurrentTenant)()),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], ReportsController.prototype, "products", null);
__decorate([
    (0, common_1.Get)('profit-loss'),
    (0, permissions_decorator_1.RequirePermissions)('reports.view'),
    __param(0, (0, current_user_decorator_1.CurrentTenant)()),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], ReportsController.prototype, "profitLoss", null);
__decorate([
    (0, common_1.Get)('cash'),
    (0, permissions_decorator_1.RequirePermissions)('reports.view'),
    __param(0, (0, current_user_decorator_1.CurrentTenant)()),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], ReportsController.prototype, "cash", null);
__decorate([
    (0, common_1.Get)('card-fees'),
    (0, permissions_decorator_1.RequirePermissions)('reports.view'),
    __param(0, (0, current_user_decorator_1.CurrentTenant)()),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], ReportsController.prototype, "cardFees", null);
ReportsController = __decorate([
    (0, swagger_1.ApiTags)('reports'),
    (0, common_1.Controller)('reports'),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], ReportsController);
let ReportsModule = class ReportsModule {
};
exports.ReportsModule = ReportsModule;
exports.ReportsModule = ReportsModule = __decorate([
    (0, common_1.Module)({ controllers: [ReportsController] })
], ReportsModule);
//# sourceMappingURL=reports.module.js.map