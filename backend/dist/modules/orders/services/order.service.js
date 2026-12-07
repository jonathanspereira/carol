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
Object.defineProperty(exports, "__esModule", { value: true });
exports.OrderService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../../database/prisma.service");
const audit_service_1 = require("../../audit/audit.service");
const order_pricing_service_1 = require("../../pricing/services/order-pricing.service");
const half_and_half_pricing_service_1 = require("../../pricing/services/half-and-half-pricing.service");
const inventory_deduction_service_1 = require("../../inventory/services/inventory-deduction.service");
const money_1 = require("../../../common/utils/money");
const crypto_1 = require("crypto");
function generateOrderNumber5() { const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; const bytes = (0, crypto_1.randomBytes)(5); let out = ''; for (let i = 0; i < 5; i++)
    out += alphabet[bytes[i] % alphabet.length]; return out; }
const ORDER_STATUSES = ['DRAFT', 'PENDING', 'CONFIRMED', 'IN_PREPARATION', 'READY', 'OUT_FOR_DELIVERY', 'DELIVERED', 'COMPLETED', 'CANCELLED'];
const DEDUCT_TRIGGER = ['CONFIRMED', 'IN_PREPARATION', 'READY', 'OUT_FOR_DELIVERY', 'DELIVERED', 'COMPLETED'];
let OrderService = class OrderService {
    constructor(prisma, pricing, halfAndHalf, inventory, audit) {
        this.prisma = prisma;
        this.pricing = pricing;
        this.halfAndHalf = halfAndHalf;
        this.inventory = inventory;
        this.audit = audit;
    }
    async create(companyId, userId, dto) {
        if (!dto.items?.length)
            throw new common_1.BadRequestException('Pedido deve conter itens');
        if (dto.idempotencyKey) {
            const e = await this.prisma.order.findFirst({ where: { companyId, idempotencyKey: dto.idempotencyKey } });
            if (e)
                return this.get(companyId, e.id);
        }
        if (dto.customerId)
            await this.prisma.customer.findFirstOrThrow({ where: { id: dto.customerId, companyId } });
        const lines = [];
        const pricingLines = [];
        let costTotal = new money_1.Decimal(0);
        for (const item of dto.items) {
            const priced = await this.priceItem(companyId, item);
            const totals = this.pricing.computeLineTotal({ unitPrice: priced.unitPrice, quantity: item.quantity, discount: item.discount ?? 0, discountType: item.discountType ?? 'VALUE', additions: priced.additions.plus(item.additions ?? 0) });
            const unitCost = priced.unitCost;
            costTotal = costTotal.plus(unitCost.times((0, money_1.toDecimal)(item.quantity)));
            pricingLines.push({ unitPrice: priced.unitPrice, quantity: (0, money_1.toDecimal)(item.quantity), discount: totals.discount, additions: totals.additions });
            lines.push({ companyId, name: priced.name, quantity: item.quantity, unitPrice: priced.unitPrice, unitCost, discount: totals.discount, additions: totals.additions, total: totals.lineTotal, product: item.productId ? { connect: { id: item.productId } } : undefined, variationId: item.variationId, halfAndHalf: item.halfAndHalf ?? false, secondFlavorProductId: item.secondFlavorProductId ?? null, customizationJson: (item.customization ?? undefined), notes: item.notes, snapshot: { create: { companyId, productId: item.productId ?? null, name: priced.name, salePrice: priced.unitPrice, cost: unitCost, ingredientCost: priced.ingredientCost, packagingCost: priced.packagingCost, laborCost: priced.laborCost, indirectCost: priced.indirectCost, customizationJson: (item.customization ?? undefined) } } });
        }
        const totals = this.pricing.computeOrderTotals(pricingLines, { deliveryFee: dto.deliveryFee ?? 0, orderDiscount: dto.orderDiscount ?? 0, orderDiscountType: dto.orderDiscountType ?? 'VALUE' });
        const status = (ORDER_STATUSES.includes(dto.status) ? dto.status : 'DRAFT');
        const { profit } = this.pricing.computeProfit(totals.total, costTotal);
        const created = await this.prisma.$transaction(async (tx) => { const orderNumber = await this.nextOrderNumber(tx, companyId); const order = await tx.order.create({ data: { companyId, orderNumber, customerId: dto.customerId, responsibleUserId: userId, cashSessionId: dto.cashSessionId, orderType: dto.orderType === 'DELIVERY' ? 'DELIVERY' : 'PICKUP', status, subtotal: totals.subtotal, discountTotal: totals.discountTotal, additionsTotal: totals.additionsTotal, deliveryFee: totals.deliveryFee, total: totals.total, costTotal: (0, money_1.money)(costTotal), profit, notes: dto.notes, deliveryAddressJson: (dto.deliveryAddress ?? undefined), deliveryInstructions: dto.deliveryInstructions, estimatedDeliveryAt: dto.estimatedDeliveryAt ? new Date(dto.estimatedDeliveryAt) : null, idempotencyKey: dto.idempotencyKey ?? null, items: { create: lines } } }); if (order.orderType === 'DELIVERY')
            await tx.delivery.create({ data: { companyId, orderId: order.id, deliveryFee: totals.deliveryFee, instructions: dto.deliveryInstructions, addressJson: (dto.deliveryAddress ?? undefined), estimatedDeliveryAt: order.estimatedDeliveryAt, responsibleUserId: userId } }); return order; });
        await this.audit.record({ companyId, userId, action: 'order.create', entityType: 'Order', entityId: created.id, after: { total: created.total } });
        if (DEDUCT_TRIGGER.includes(created.status))
            await this.applyInventoryDeduction(companyId, created.id, userId);
        return this.get(companyId, created.id);
    }
    async setStatus(companyId, userId, id, status) { if (!ORDER_STATUSES.includes(status))
        throw new common_1.BadRequestException(`Status inválido: ${status}`); const order = await this.prisma.order.findFirst({ where: { id, companyId } }); if (!order)
        throw new common_1.NotFoundException('Pedido não encontrado'); const prev = order.status; await this.prisma.order.update({ where: { id }, data: { status: status, cancelledAt: status === 'CANCELLED' ? new Date() : order.cancelledAt } }); await this.audit.record({ companyId, userId, action: 'order.status', entityType: 'Order', entityId: id, before: { status: prev }, after: { status } }); if (status === 'CANCELLED' && order.inventoryDeducted)
        await this.reverseInventory(companyId, id, userId); if (DEDUCT_TRIGGER.includes(status) && !order.inventoryDeducted && status !== 'CANCELLED')
        await this.applyInventoryDeduction(companyId, id, userId); return this.get(companyId, id); }
    async updateOrder(companyId, userId, id, dto) {
        const order = await this.prisma.order.findFirst({ where: { id, companyId }, include: { items: true } });
        if (!order)
            throw new common_1.NotFoundException('Pedido não encontrado');
        if (order.status === 'CANCELLED')
            throw new common_1.BadRequestException('Pedido cancelado');
        if (dto.customerId)
            await this.prisma.customer.findFirstOrThrow({ where: { id: dto.customerId, companyId } });
        let subtotal = new money_1.Decimal(0);
        let lineDiscounts = new money_1.Decimal(0);
        let additionsTotal = new money_1.Decimal(0);
        let costTotal = (0, money_1.toDecimal)(order.costTotal);
        if (dto.items && dto.items.length) {
            const newLines = [];
            costTotal = new money_1.Decimal(0);
            for (const item of dto.items) {
                const priced = await this.priceItem(companyId, item);
                const totals = this.pricing.computeLineTotal({ unitPrice: priced.unitPrice, quantity: item.quantity, discount: item.discount ?? 0, discountType: item.discountType ?? 'VALUE', additions: priced.additions.plus(item.additions ?? 0) });
                costTotal = costTotal.plus(priced.unitCost.times((0, money_1.toDecimal)(item.quantity)));
                newLines.push({ companyId, name: priced.name, quantity: item.quantity, unitPrice: priced.unitPrice, unitCost: priced.unitCost, discount: totals.discount, additions: totals.additions, total: totals.lineTotal, product: item.productId ? { connect: { id: item.productId } } : undefined, variationId: item.variationId, halfAndHalf: item.halfAndHalf ?? false, secondFlavorProductId: item.secondFlavorProductId ?? null, customizationJson: (item.customization ?? undefined), notes: item.notes, snapshot: { create: { companyId, productId: item.productId ?? null, name: priced.name, salePrice: priced.unitPrice, cost: priced.unitCost } } });
            }
            await this.prisma.orderItem.deleteMany({ where: { orderId: id } });
            for (const l of newLines)
                await this.prisma.orderItem.create({ data: { ...l, orderId: id, order: undefined, companyId } });
            for (const it of newLines) { }
            const recreated = await this.prisma.orderItem.findMany({ where: { orderId: id } });
            subtotal = new money_1.Decimal(0);
            lineDiscounts = new money_1.Decimal(0);
            additionsTotal = new money_1.Decimal(0);
            for (const it of recreated) {
                subtotal = subtotal.plus((0, money_1.toDecimal)(it.unitPrice).times((0, money_1.toDecimal)(it.quantity)));
                lineDiscounts = lineDiscounts.plus((0, money_1.toDecimal)(it.discount));
                additionsTotal = additionsTotal.plus((0, money_1.toDecimal)(it.additions));
            }
        }
        else {
            for (const it of order.items) {
                subtotal = subtotal.plus((0, money_1.toDecimal)(it.unitPrice).times((0, money_1.toDecimal)(it.quantity)));
                lineDiscounts = lineDiscounts.plus((0, money_1.toDecimal)(it.discount));
                additionsTotal = additionsTotal.plus((0, money_1.toDecimal)(it.additions));
            }
        }
        subtotal = (0, money_1.money)(subtotal);
        const deliveryFee = (0, money_1.money)(dto.deliveryFee ?? order.deliveryFee);
        let orderDiscountAmount = new money_1.Decimal(0);
        const providedDiscount = dto.orderDiscount;
        if (providedDiscount !== undefined)
            orderDiscountAmount = (dto.orderDiscountType === 'PERCENT') ? (0, money_1.money)(subtotal.times((0, money_1.toDecimal)(providedDiscount).div(100))) : (0, money_1.money)((0, money_1.toDecimal)(providedDiscount));
        else
            orderDiscountAmount = (0, money_1.money)(order.discountTotal.minus(lineDiscounts));
        const discountTotal = (0, money_1.money)(lineDiscounts.plus(orderDiscountAmount));
        let total = (0, money_1.money)(subtotal.minus(discountTotal).plus(additionsTotal).plus(deliveryFee));
        if (total.isNegative())
            total = (0, money_1.money)(0);
        const { profit } = this.pricing.computeProfit(total, costTotal);
        await this.prisma.order.update({ where: { id }, data: { customerId: dto.customerId ?? order.customerId, orderType: dto.orderType === 'DELIVERY' ? 'DELIVERY' : dto.orderType === 'PICKUP' ? 'PICKUP' : order.orderType, notes: dto.notes ?? order.notes, deliveryInstructions: dto.deliveryInstructions ?? order.deliveryInstructions, subtotal, discountTotal, deliveryFee, total, profit, costTotal: (0, money_1.money)(costTotal) } });
        await this.audit.record({ companyId, userId, action: 'order.edit', entityType: 'Order', entityId: id });
        return this.get(companyId, id);
    }
    async duplicate(companyId, userId, id) { const o = await this.prisma.order.findFirst({ where: { id, companyId }, include: { items: true } }); if (!o)
        throw new common_1.NotFoundException('Pedido não encontrado'); const items = o.items.map((i) => ({ productId: i.productId ?? undefined, variationId: i.variationId ?? undefined, name: i.name, quantity: (0, money_1.toDecimal)(i.quantity).toNumber(), discount: (0, money_1.toDecimal)(i.discount).toNumber(), additions: (0, money_1.toDecimal)(i.additions).toNumber(), halfAndHalf: i.halfAndHalf, secondFlavorProductId: i.secondFlavorProductId ?? undefined, customization: i.customizationJson ?? undefined, notes: i.notes ?? undefined })); return this.create(companyId, userId, { customerId: o.customerId ?? undefined, orderType: o.orderType, orderDiscount: (0, money_1.toDecimal)(o.discountTotal).toNumber(), deliveryFee: (0, money_1.toDecimal)(o.deliveryFee).toNumber(), notes: o.notes ?? undefined, status: 'DRAFT', items }); }
    async get(companyId, id) { return this.prisma.order.findFirstOrThrow({ where: { id, companyId }, include: { items: { include: { snapshot: true } }, payments: true, refunds: true, delivery: true, customer: true } }); }
    async priceItem(companyId, item) { const zero = { additions: new money_1.Decimal(0), ingredientCost: new money_1.Decimal(0), packagingCost: new money_1.Decimal(0), laborCost: new money_1.Decimal(0), indirectCost: new money_1.Decimal(0) }; if (!item.productId)
        return { name: item.name ?? 'Item', unitPrice: (0, money_1.money)(item.additions ?? 0), unitCost: new money_1.Decimal(0), ...zero, additions: new money_1.Decimal(0) }; const product = await this.prisma.product.findFirst({ where: { id: item.productId, companyId } }); if (!product)
        throw new common_1.BadRequestException(`Produto não encontrado: ${item.productId}`); const variation = item.variationId ? await this.prisma.productVariation.findFirst({ where: { id: item.variationId, productId: product.id } }) : null; let unitPrice = product.salePrice.plus(variation?.priceDelta ?? 0); let unitCost = product.totalCost.plus(variation?.costDelta ?? 0); if (item.halfAndHalf && item.secondFlavorProductId) {
        const second = await this.prisma.product.findFirst({ where: { id: item.secondFlavorProductId, companyId } });
        if (!second)
            throw new common_1.BadRequestException('Segundo sabor não encontrado');
        const hh = this.halfAndHalf.calculate({ flavorA: { productId: product.id, sellingPrice: unitPrice, productionCost: unitCost }, flavorB: { productId: second.id, sellingPrice: second.salePrice, productionCost: second.totalCost }, addonsPrice: item.additions ?? 0 });
        unitPrice = hh.sellingPrice;
        unitCost = hh.productionCost;
        return { name: `${product.name} / ${second.name}`, unitPrice, unitCost, additions: new money_1.Decimal(0), ingredientCost: unitCost, packagingCost: new money_1.Decimal(0), laborCost: new money_1.Decimal(0), indirectCost: new money_1.Decimal(0) };
    } return { name: product.name, unitPrice, unitCost, additions: new money_1.Decimal(0), ingredientCost: product.ingredientCost, packagingCost: product.packagingCost, laborCost: product.laborCost, indirectCost: product.indirectCost }; }
    async applyInventoryDeduction(companyId, orderId, operatorId) {
        const order = await this.prisma.order.findFirst({ where: { id: orderId, companyId }, include: { items: true } });
        if (!order || order.inventoryDeducted || order.status === 'CANCELLED')
            return;
        const productIds = order.items.map((i) => i.productId).filter((x) => !!x);
        const recipes = await this.prisma.recipe.findMany({ where: { companyId, productId: { in: productIds } }, include: { items: true } });
        const recipesByProduct = new Map();
        for (const r of recipes)
            recipesByProduct.set(r.productId, { yieldQuantity: r.yieldQuantity, items: r.items.map((i) => ({ ingredientId: i.ingredientId, quantity: i.quantity, wasteFactorPercent: i.wasteFactorPercent })) });
        const tracked = await this.prisma.product.findMany({ where: { companyId, id: { in: productIds }, trackStock: true }, select: { id: true } });
        const trackedSet = new Set(tracked.map((p) => p.id));
        const plan = this.inventory.computeRequiredQuantities(order.items.map((i) => ({ productId: i.productId, quantity: i.quantity, halfAndHalf: i.halfAndHalf, secondFlavorProductId: i.secondFlavorProductId })), recipesByProduct, { trackProductStock: (pid) => trackedSet.has(pid) });
        await this.prisma.$transaction(async (tx) => { for (const ing of plan.ingredients) {
            const inv = await tx.inventory.findFirst({ where: { companyId, ingredientId: ing.ingredientId } });
            if (!inv)
                continue;
            const newQty = inv.currentQuantity.minus(ing.quantity);
            await tx.inventory.update({ where: { id: inv.id }, data: { currentQuantity: newQty } });
            await tx.inventoryMovement.create({ data: { companyId, inventoryId: inv.id, type: 'ORDER_DEDUCTION', quantity: ing.quantity.neg(), balanceAfter: newQty, unitCost: inv.unitCost, referenceType: 'ORDER', referenceId: orderId, operatorId, reason: `Pedido ${order.orderNumber}` } });
        } for (const prod of plan.products) {
            const inv = await tx.inventory.findFirst({ where: { companyId, productId: prod.productId } });
            if (!inv)
                continue;
            const newQty = inv.currentQuantity.minus(prod.quantity);
            await tx.inventory.update({ where: { id: inv.id }, data: { currentQuantity: newQty } });
            await tx.inventoryMovement.create({ data: { companyId, inventoryId: inv.id, type: 'ORDER_DEDUCTION', quantity: prod.quantity.neg(), balanceAfter: newQty, unitCost: inv.unitCost, referenceType: 'ORDER', referenceId: orderId, operatorId, reason: `Pedido ${order.orderNumber}` } });
        } await tx.order.update({ where: { id: orderId }, data: { inventoryDeducted: true } }); });
    }
    async reverseInventory(companyId, orderId, operatorId) { const order = await this.prisma.order.findFirst({ where: { id: orderId, companyId } }); if (!order || !order.inventoryDeducted)
        return; const movements = await this.prisma.inventoryMovement.findMany({ where: { companyId, referenceType: 'ORDER', referenceId: orderId, type: 'ORDER_DEDUCTION' } }); await this.prisma.$transaction(async (tx) => { for (const m of movements) {
        const inv = await tx.inventory.findUnique({ where: { id: m.inventoryId } });
        if (!inv)
            continue;
        const restored = m.quantity.neg();
        const newQty = inv.currentQuantity.plus(restored);
        await tx.inventory.update({ where: { id: inv.id }, data: { currentQuantity: newQty } });
        await tx.inventoryMovement.create({ data: { companyId, inventoryId: inv.id, type: 'RETURN', quantity: restored, balanceAfter: newQty, unitCost: inv.unitCost, referenceType: 'ORDER_CANCEL', referenceId: orderId, operatorId, reason: `Cancelamento pedido ${order.orderNumber}` } });
    } await tx.order.update({ where: { id: orderId }, data: { inventoryDeducted: false } }); }); }
    async nextOrderNumber(tx, companyId) {
        for (let attempt = 0; attempt < 20; attempt++) {
            const n = generateOrderNumber5();
            const clash = await tx.order.findFirst({ where: { companyId, orderNumber: n }, select: { id: true } });
            if (!clash)
                return n;
        }
        throw new common_1.BadRequestException('Could not allocate order number');
    }
};
exports.OrderService = OrderService;
exports.OrderService = OrderService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, order_pricing_service_1.OrderPricingService, half_and_half_pricing_service_1.HalfAndHalfPricingService, inventory_deduction_service_1.InventoryDeductionService, audit_service_1.AuditService])
], OrderService);
//# sourceMappingURL=order.service.js.map