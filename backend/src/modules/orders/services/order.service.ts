import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { OrderStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../../../database/prisma.service';
import { AuditService } from '../../audit/audit.service';
import { OrderPricingService } from '../../pricing/services/order-pricing.service';
import { HalfAndHalfPricingService } from '../../pricing/services/half-and-half-pricing.service';
import { InventoryDeductionService, RecipeDefinition } from '../../inventory/services/inventory-deduction.service';
import { CreateOrderDto, OrderItemDto } from '../dto/order.dto';
import { Decimal, money, toDecimal } from '../../../common/utils/money';

const ORDER_STATUSES: OrderStatus[] = ['DRAFT','PENDING','CONFIRMED','IN_PREPARATION','READY','OUT_FOR_DELIVERY','DELIVERED','COMPLETED','CANCELLED'];
const DEDUCT_TRIGGER: OrderStatus[] = ['CONFIRMED','IN_PREPARATION','READY','OUT_FOR_DELIVERY','DELIVERED','COMPLETED'];

@Injectable()
export class OrderService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly pricing: OrderPricingService,
    private readonly halfAndHalf: HalfAndHalfPricingService,
    private readonly inventory: InventoryDeductionService,
    private readonly audit: AuditService
  ) {}

  async create(companyId: string, userId: string, dto: CreateOrderDto): Promise<unknown> {
    if (!dto.items?.length) throw new BadRequestException('Pedido deve conter itens');
    // idempotency
    if (dto.idempotencyKey) {
      const existing = await this.prisma.order.findFirst({ where: { companyId, idempotencyKey: dto.idempotencyKey } });
      if (existing) return this.get(companyId, existing.id);
    }
    if (dto.customerId) await this.prisma.customer.findFirstOrThrow({ where: { id: dto.customerId, companyId } });

    // Build priced lines (server-side, never trust frontend totals)
    const lines: Prisma.OrderItemCreateWithoutOrderInput[] = [];
    const pricingLines: { unitPrice: Decimal; quantity: Decimal; discount: Decimal; additions: Decimal }[] = [];
    let costTotal = new Decimal(0);

    for (const item of dto.items) {
      const priced = await this.priceItem(companyId, item);
      const totals = this.pricing.computeLineTotal({ unitPrice: priced.unitPrice, quantity: item.quantity, discount: item.discount ?? 0, additions: priced.additions.plus(item.additions ?? 0) });
      const lineTotal = totals.lineTotal;
      const unitCost = priced.unitCost;
      costTotal = costTotal.plus(unitCost.times(toDecimal(item.quantity)));
      pricingLines.push({ unitPrice: priced.unitPrice, quantity: toDecimal(item.quantity), discount: totals.discount, additions: totals.additions });
      lines.push({
        companyId, name: priced.name, quantity: item.quantity, unitPrice: priced.unitPrice, unitCost,
        discount: totals.discount, additions: totals.additions, total: lineTotal,
        product: item.productId ? { connect: { id: item.productId } } : undefined, variationId: item.variationId,
        halfAndHalf: item.halfAndHalf ?? false, secondFlavorProductId: item.secondFlavorProductId ?? null,
        customizationJson: (item.customization ?? undefined) as Prisma.InputJsonValue, notes: item.notes,
        snapshot: { create: { companyId, productId: item.productId ?? null, name: priced.name, salePrice: priced.unitPrice, cost: unitCost, ingredientCost: priced.ingredientCost, packagingCost: priced.packagingCost, laborCost: priced.laborCost, indirectCost: priced.indirectCost, customizationJson: (item.customization ?? undefined) as Prisma.InputJsonValue } }
      });
    }

    const totals = this.pricing.computeOrderTotals(pricingLines, { deliveryFee: dto.deliveryFee ?? 0, orderDiscount: dto.orderDiscount ?? 0 });
    const status = (ORDER_STATUSES.includes(dto.status as OrderStatus) ? dto.status : 'DRAFT') as OrderStatus;
    const { profit } = this.pricing.computeProfit(totals.total, costTotal);

    const created = await this.prisma.$transaction(async (tx) => {
      const orderNumber = await this.nextOrderNumber(tx, companyId);
      const order = await tx.order.create({
        data: {
          companyId, orderNumber, customerId: dto.customerId, responsibleUserId: userId, cashSessionId: dto.cashSessionId,
          orderType: dto.orderType === 'DELIVERY' ? 'DELIVERY' : 'PICKUP', status,
          subtotal: totals.subtotal, discountTotal: totals.discountTotal, additionsTotal: totals.additionsTotal, deliveryFee: totals.deliveryFee, total: totals.total,
          costTotal: money(costTotal), profit, notes: dto.notes, deliveryAddressJson: (dto.deliveryAddress ?? undefined) as Prisma.InputJsonValue, deliveryInstructions: dto.deliveryInstructions,
          estimatedDeliveryAt: dto.estimatedDeliveryAt ? new Date(dto.estimatedDeliveryAt) : null, idempotencyKey: dto.idempotencyKey ?? null,
          items: { create: lines }
        }
      });
      if (order.orderType === 'DELIVERY') {
        await tx.delivery.create({ data: { companyId, orderId: order.id, deliveryFee: totals.deliveryFee, instructions: dto.deliveryInstructions, addressJson: (dto.deliveryAddress ?? undefined) as Prisma.InputJsonValue, estimatedDeliveryAt: order.estimatedDeliveryAt, responsibleUserId: userId } });
      }
      return order;
    });

    await this.audit.record({ companyId, userId, action: 'order.create', entityType: 'Order', entityId: created.id, after: { total: created.total } });
    if (DEDUCT_TRIGGER.includes(created.status)) await this.applyInventoryDeduction(companyId, created.id, userId);
    return this.get(companyId, created.id);
  }

  async setStatus(companyId: string, userId: string, id: string, status: string): Promise<unknown> {
    if (!ORDER_STATUSES.includes(status as OrderStatus)) throw new BadRequestException(`Status inválido: ${status}`);
    const order = await this.prisma.order.findFirst({ where: { id, companyId } });
    if (!order) throw new NotFoundException('Pedido não encontrado');
    const prev = order.status;
    await this.prisma.order.update({ where: { id }, data: { status: status as OrderStatus, cancelledAt: status === 'CANCELLED' ? new Date() : order.cancelledAt } });
    // NOTE: payment status is independent; completing an order does NOT mark it paid.
    await this.audit.record({ companyId, userId, action: 'order.status', entityType: 'Order', entityId: id, before: { status: prev }, after: { status } });

    if (status === 'CANCELLED' && order.inventoryDeducted) await this.reverseInventory(companyId, id, userId);
    if (DEDUCT_TRIGGER.includes(status as OrderStatus) && !order.inventoryDeducted && status !== 'CANCELLED') await this.applyInventoryDeduction(companyId, id, userId);
    return this.get(companyId, id);
  }

  async duplicate(companyId: string, userId: string, id: string): Promise<unknown> {
    const order = await this.prisma.order.findFirst({ where: { id, companyId }, include: { items: true } });
    if (!order) throw new NotFoundException('Pedido não encontrado');
    const items: OrderItemDto[] = order.items.map((i) => ({ productId: i.productId ?? undefined, variationId: i.variationId ?? undefined, name: i.name, quantity: toDecimal(i.quantity).toNumber(), discount: toDecimal(i.discount).toNumber(), additions: toDecimal(i.additions).toNumber(), halfAndHalf: i.halfAndHalf, secondFlavorProductId: i.secondFlavorProductId ?? undefined, customization: i.customizationJson ?? undefined, notes: i.notes ?? undefined }));
    return this.create(companyId, userId, { customerId: order.customerId ?? undefined, orderType: order.orderType, orderDiscount: toDecimal(order.discountTotal).toNumber(), deliveryFee: toDecimal(order.deliveryFee).toNumber(), notes: order.notes ?? undefined, status: 'DRAFT', items });
  }

  async get(companyId: string, id: string): Promise<unknown> {
    return this.prisma.order.findFirstOrThrow({ where: { id, companyId }, include: { items: { include: { snapshot: true } }, payments: true, refunds: true, delivery: true, customer: true } });
  }

  // ------------------------------------------------------------ pricing
  private async priceItem(companyId: string, item: OrderItemDto): Promise<{ name: string; unitPrice: Decimal; unitCost: Decimal; additions: Decimal; ingredientCost: Decimal; packagingCost: Decimal; laborCost: Decimal; indirectCost: Decimal }> {
    const zero = { additions: new Decimal(0), ingredientCost: new Decimal(0), packagingCost: new Decimal(0), laborCost: new Decimal(0), indirectCost: new Decimal(0) };
    if (!item.productId) {
      return { name: item.name ?? 'Item', unitPrice: money(item.additions ?? 0), unitCost: new Decimal(0), ...zero, additions: new Decimal(0) };
    }
    const product = await this.prisma.product.findFirst({ where: { id: item.productId, companyId } });
    if (!product) throw new BadRequestException(`Produto não encontrado: ${item.productId}`);
    const variation = item.variationId ? await this.prisma.productVariation.findFirst({ where: { id: item.variationId, productId: product.id } }) : null;
    let unitPrice = product.salePrice.plus(variation?.priceDelta ?? 0);
    let unitCost = product.totalCost.plus(variation?.costDelta ?? 0);

    if (item.halfAndHalf && item.secondFlavorProductId) {
      const second = await this.prisma.product.findFirst({ where: { id: item.secondFlavorProductId, companyId } });
      if (!second) throw new BadRequestException('Segundo sabor não encontrado');
      const hh = this.halfAndHalf.calculate({ flavorA: { productId: product.id, sellingPrice: unitPrice, productionCost: unitCost }, flavorB: { productId: second.id, sellingPrice: second.salePrice, productionCost: second.totalCost }, addonsPrice: item.additions ?? 0 });
      unitPrice = hh.sellingPrice;
      unitCost = hh.productionCost;
      // half-and-half addons price already included in hh; don't double count
      return { name: `${product.name} / ${second.name}`, unitPrice, unitCost, additions: new Decimal(0), ingredientCost: unitCost, packagingCost: new Decimal(0), laborCost: new Decimal(0), indirectCost: new Decimal(0) };
    }

    return { name: product.name, unitPrice, unitCost, additions: new Decimal(0), ingredientCost: product.ingredientCost, packagingCost: product.packagingCost, laborCost: product.laborCost, indirectCost: product.indirectCost };
  }

  // ------------------------------------------------------------ inventory
  async applyInventoryDeduction(companyId: string, orderId: string, operatorId?: string): Promise<void> {
    const order = await this.prisma.order.findFirst({ where: { id: orderId, companyId }, include: { items: true } });
    if (!order || order.inventoryDeducted || order.status === 'CANCELLED') return;

    const productIds = order.items.map((i) => i.productId).filter((x): x is string => !!x);
    const recipes = await this.prisma.recipe.findMany({ where: { companyId, productId: { in: productIds } }, include: { items: true } });
    const recipesByProduct = new Map<string, RecipeDefinition>();
    for (const r of recipes) recipesByProduct.set(r.productId, { yieldQuantity: r.yieldQuantity, items: r.items.map((i) => ({ ingredientId: i.ingredientId, quantity: i.quantity, wasteFactorPercent: i.wasteFactorPercent })) });

    const trackedProducts = await this.prisma.product.findMany({ where: { companyId, id: { in: productIds }, trackStock: true }, select: { id: true } });
    const trackedSet = new Set(trackedProducts.map((p) => p.id));

    const plan = this.inventory.computeRequiredQuantities(
      order.items.map((i) => ({ productId: i.productId, quantity: i.quantity, halfAndHalf: i.halfAndHalf, secondFlavorProductId: i.secondFlavorProductId })),
      recipesByProduct,
      { trackProductStock: (pid) => trackedSet.has(pid) }
    );

    await this.prisma.$transaction(async (tx) => {
      for (const ing of plan.ingredients) {
        const inv = await tx.inventory.findFirst({ where: { companyId, ingredientId: ing.ingredientId } });
        if (!inv) continue;
        const newQty = inv.currentQuantity.minus(ing.quantity);
        await tx.inventory.update({ where: { id: inv.id }, data: { currentQuantity: newQty } });
        await tx.inventoryMovement.create({ data: { companyId, inventoryId: inv.id, type: 'ORDER_DEDUCTION', quantity: ing.quantity.neg(), balanceAfter: newQty, unitCost: inv.unitCost, referenceType: 'ORDER', referenceId: orderId, operatorId, reason: `Pedido ${order.orderNumber}` } });
      }
      for (const prod of plan.products) {
        const inv = await tx.inventory.findFirst({ where: { companyId, productId: prod.productId } });
        if (!inv) continue;
        const newQty = inv.currentQuantity.minus(prod.quantity);
        await tx.inventory.update({ where: { id: inv.id }, data: { currentQuantity: newQty } });
        await tx.inventoryMovement.create({ data: { companyId, inventoryId: inv.id, type: 'ORDER_DEDUCTION', quantity: prod.quantity.neg(), balanceAfter: newQty, unitCost: inv.unitCost, referenceType: 'ORDER', referenceId: orderId, operatorId, reason: `Pedido ${order.orderNumber}` } });
      }
      await tx.order.update({ where: { id: orderId }, data: { inventoryDeducted: true } });
    });
  }

  async reverseInventory(companyId: string, orderId: string, operatorId?: string): Promise<void> {
    const order = await this.prisma.order.findFirst({ where: { id: orderId, companyId } });
    if (!order || !order.inventoryDeducted) return;
    const movements = await this.prisma.inventoryMovement.findMany({ where: { companyId, referenceType: 'ORDER', referenceId: orderId, type: 'ORDER_DEDUCTION' } });
    await this.prisma.$transaction(async (tx) => {
      for (const m of movements) {
        const inv = await tx.inventory.findUnique({ where: { id: m.inventoryId } });
        if (!inv) continue;
        const restored = m.quantity.neg(); // original was negative
        const newQty = inv.currentQuantity.plus(restored);
        await tx.inventory.update({ where: { id: inv.id }, data: { currentQuantity: newQty } });
        await tx.inventoryMovement.create({ data: { companyId, inventoryId: inv.id, type: 'RETURN', quantity: restored, balanceAfter: newQty, unitCost: inv.unitCost, referenceType: 'ORDER_CANCEL', referenceId: orderId, operatorId, reason: `Cancelamento pedido ${order.orderNumber}` } });
      }
      await tx.order.update({ where: { id: orderId }, data: { inventoryDeducted: false } });
    });
  }

  private async nextOrderNumber(tx: Prisma.TransactionClient, companyId: string): Promise<string> {
    const settings = await tx.companySettings.findUnique({ where: { companyId } });
    const seq = (settings?.orderNumberSeq ?? 0) + 1;
    const prefix = settings?.orderNumberPrefix ?? 'PED';
    await tx.companySettings.upsert({ where: { companyId }, update: { orderNumberSeq: seq }, create: { companyId, orderNumberSeq: seq } });
    return `${prefix}-${String(seq).padStart(6, '0')}`;
  }
}
