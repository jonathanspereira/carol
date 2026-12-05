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
exports.OrdersModule = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const prisma_service_1 = require("../../database/prisma.service");
const current_user_decorator_1 = require("../../common/decorators/current-user.decorator");
const permissions_decorator_1 = require("../../common/decorators/permissions.decorator");
const pagination_1 = require("../../common/utils/pagination");
const pricing_module_1 = require("../pricing/pricing.module");
const inventory_module_1 = require("../inventory/inventory.module");
const order_service_1 = require("./services/order.service");
const order_dto_1 = require("./dto/order.dto");
let OrdersController = class OrdersController {
    constructor(orders, prisma) {
        this.orders = orders;
        this.prisma = prisma;
    }
    async list(companyId, q) { const { page, pageSize } = (0, pagination_1.normalizePagination)({ page: Number(q.page), pageSize: Number(q.pageSize) }); const where = { companyId, ...(q.status ? { status: q.status } : {}), ...(q.paymentStatus ? { paymentStatus: q.paymentStatus } : {}), ...(q.search ? { OR: [{ orderNumber: { contains: q.search, mode: 'insensitive' } }, { customer: { name: { contains: q.search, mode: 'insensitive' } } }] } : {}) }; const [data, total] = await this.prisma.$transaction([this.prisma.order.findMany({ where, skip: (page - 1) * pageSize, take: pageSize, orderBy: { createdAt: q.sortOrder === 'asc' ? 'asc' : 'desc' }, include: { customer: true, payments: { select: { method: true, amount: true } }, items: { select: { id: true, name: true, quantity: true, total: true, unitPrice: true } }, _count: { select: { items: true, payments: true } } } }), this.prisma.order.count({ where })]); return (0, pagination_1.buildPaginated)(data, total, page, pageSize); }
    get(companyId, id) { return this.orders.get(companyId, id); }
    create(companyId, user, dto) { return this.orders.create(companyId, user.userId, dto); }
    update(companyId, user, id, dto) { return this.orders.updateOrder(companyId, user.userId, id, dto); }
    setStatus(companyId, user, id, dto) { return this.orders.setStatus(companyId, user.userId, id, dto.status); }
    cancel(companyId, user, id, body) { return this.orders.setStatus(companyId, user.userId, id, 'CANCELLED').then(async (r) => { if (body?.reason)
        await this.prisma.order.update({ where: { id }, data: { cancellationReason: body.reason } }); return r; }); }
    duplicate(companyId, user, id) { return this.orders.duplicate(companyId, user.userId, id); }
};
__decorate([
    (0, common_1.Get)(),
    (0, permissions_decorator_1.RequirePermissions)('orders.view'),
    __param(0, (0, current_user_decorator_1.CurrentTenant)()),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], OrdersController.prototype, "list", null);
__decorate([
    (0, common_1.Get)(':id'),
    (0, permissions_decorator_1.RequirePermissions)('orders.view'),
    __param(0, (0, current_user_decorator_1.CurrentTenant)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", void 0)
], OrdersController.prototype, "get", null);
__decorate([
    (0, common_1.Post)(),
    (0, permissions_decorator_1.RequirePermissions)('orders.create'),
    __param(0, (0, current_user_decorator_1.CurrentTenant)()),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, order_dto_1.CreateOrderDto]),
    __metadata("design:returntype", void 0)
], OrdersController.prototype, "create", null);
__decorate([
    (0, common_1.Patch)(':id'),
    (0, permissions_decorator_1.RequirePermissions)('orders.edit'),
    __param(0, (0, current_user_decorator_1.CurrentTenant)()),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __param(2, (0, common_1.Param)('id')),
    __param(3, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, String, Object]),
    __metadata("design:returntype", void 0)
], OrdersController.prototype, "update", null);
__decorate([
    (0, common_1.Patch)(':id/status'),
    (0, permissions_decorator_1.RequirePermissions)('orders.edit'),
    __param(0, (0, current_user_decorator_1.CurrentTenant)()),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __param(2, (0, common_1.Param)('id')),
    __param(3, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, String, order_dto_1.UpdateOrderStatusDto]),
    __metadata("design:returntype", void 0)
], OrdersController.prototype, "setStatus", null);
__decorate([
    (0, common_1.Post)(':id/cancel'),
    (0, permissions_decorator_1.RequirePermissions)('orders.cancel'),
    __param(0, (0, current_user_decorator_1.CurrentTenant)()),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __param(2, (0, common_1.Param)('id')),
    __param(3, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, String, Object]),
    __metadata("design:returntype", void 0)
], OrdersController.prototype, "cancel", null);
__decorate([
    (0, common_1.Post)(':id/duplicate'),
    (0, permissions_decorator_1.RequirePermissions)('orders.create'),
    __param(0, (0, current_user_decorator_1.CurrentTenant)()),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __param(2, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, String]),
    __metadata("design:returntype", void 0)
], OrdersController.prototype, "duplicate", null);
OrdersController = __decorate([
    (0, swagger_1.ApiTags)('orders'),
    (0, common_1.Controller)('orders'),
    __metadata("design:paramtypes", [order_service_1.OrderService, prisma_service_1.PrismaService])
], OrdersController);
let OrdersModule = class OrdersModule {
};
exports.OrdersModule = OrdersModule;
exports.OrdersModule = OrdersModule = __decorate([
    (0, common_1.Module)({ imports: [pricing_module_1.PricingModule, inventory_module_1.InventoryModule], controllers: [OrdersController], providers: [order_service_1.OrderService], exports: [order_service_1.OrderService] })
], OrdersModule);
//# sourceMappingURL=orders.module.js.map