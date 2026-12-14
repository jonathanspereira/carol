import { BadRequestException, Injectable, NotFoundException, Optional } from '@nestjs/common';
import { OrderStatus, Prisma } from '@prisma/client';
import { randomBytes } from 'crypto';
import { PrismaService } from '../../../database/prisma.service';
import { AuditService } from '../../audit/audit.service';
import { OrderPricingService } from '../../pricing/services/order-pricing.service';
import { HalfAndHalfPricingService } from '../../pricing/services/half-and-half-pricing.service';
import { ComboPricingService } from '../../combos/services/combo-pricing.service';
import { InventoryDeductionService, OrderItemForDeduction, RecipeDefinition } from '../../inventory/services/inventory-deduction.service';
import { CreateOrderDto, OrderItemDto, SelectedProductOptionDto } from '../dto/order.dto';
import { Decimal, money, toDecimal } from '../../../common/utils/money';

export function generateOrderNumber5(): string {
  const bytes = randomBytes(5);
  return Array.from(bytes, (byte) => String(byte % 10)).join('');
}

export interface OptionValueEntry {
  value: string;
  priceDelta?: number | string;
  costDelta?: number | string;
}

export interface PricedItemResult {
  name: string;
  unitPrice: Decimal;
  unitCost: Decimal;
  additionsPerUnit: Decimal;
  ingredientCost: Decimal;
  packagingCost: Decimal;
  laborCost: Decimal;
  indirectCost: Decimal;
  customizationJson: Record<string, unknown> | undefined;
  productId?: string;
  comboId?: string;
  variationId?: string;
  halfAndHalf: boolean;
  secondFlavorProductId?: string | null;
}

export interface PriceItemsOptions {
  enforceAvailability?: boolean;
  allowManualAdditions?: boolean;
  allowNegativeStock?: boolean;
}

const ORDER_STATUSES: OrderStatus[] = [
  'DRAFT',
  'PENDING',
  'CONFIRMED',
  'IN_PREPARATION',
  'READY',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'COMPLETED',
  'CANCELLED',
];

export const DEDUCT_TRIGGER: OrderStatus[] = [
  'CONFIRMED',
  'IN_PREPARATION',
  'READY',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'COMPLETED',
];

@Injectable()
export class OrderService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly pricing: OrderPricingService,
    private readonly halfAndHalf: HalfAndHalfPricingService,
    private readonly inventory: InventoryDeductionService,
    private readonly audit: AuditService,
    @Optional() private readonly comboPricing?: ComboPricingService,
  ) {}

  private getComboPricing(): ComboPricingService {
    return this.comboPricing ?? new ComboPricingService();
  }

  /**
   * Validate an optional active `Coupon` for this company; returns linkage + discount definition.
   * `companyId` is always from verified tenant context; coupon codes are per-store.
   */
  async resolveCoupon(companyId: string, couponCodeRaw?: string | null): Promise<{ id: string; code: string; type: 'VALUE' | 'PERCENT'; value: number; singleUse?: boolean; customerId?: string | null; usedAt?: Date | null } | null> {
    const raw = (couponCodeRaw ?? '').trim();
    if (!raw) return null;
    const code = raw.toUpperCase().replace(/\s+/g, '');
    const coupon = await this.prisma.coupon.findFirst({ where: { companyId, code } });
    if (!coupon || !coupon.active) throw new BadRequestException('Cupom inválido ou inativo');
    if (coupon.singleUse && coupon.usedAt) throw new BadRequestException('Este cupom já foi utilizado.');
    if (coupon.expiresAt && coupon.expiresAt.getTime() < Date.now()) throw new BadRequestException('Cupom expirado');
    return { id: coupon.id, code: coupon.code, type: coupon.type as 'VALUE' | 'PERCENT', value: Number(coupon.value), singleUse: coupon.singleUse, customerId: coupon.customerId, usedAt: coupon.usedAt };
  }



  async create(companyId: string, userId: string, dto: CreateOrderDto): Promise<unknown> {
    if (!dto.items?.length) throw new BadRequestException('Pedido deve conter itens');
    if (dto.idempotencyKey) {
      const e = await this.prisma.order.findFirst({ where: { companyId, idempotencyKey: dto.idempotencyKey } });
      if (e) return this.get(companyId, e.id);
    }
    if (dto.customerId) await this.prisma.customer.findFirstOrThrow({ where: { id: dto.customerId, companyId } });

    const prepared = await this.prepareOrderLines(companyId, dto.items, {
      enforceAvailability: false,
      allowManualAdditions: true,
      allowNegativeStock: true,
    });

    const coupon = await this.resolveCoupon(companyId, dto.couponCode);
    const explicitOrderDiscount = dto.orderDiscount !== undefined;
    let orderDiscount: number = dto.orderDiscount ?? 0;
    let orderDiscountType: 'VALUE' | 'PERCENT' = dto.orderDiscountType ?? 'VALUE';
    if (coupon && !explicitOrderDiscount) { orderDiscount = coupon.value; orderDiscountType = coupon.type; }

    const totals = this.pricing.computeOrderTotals(prepared.pricingLines, {
      deliveryFee: dto.deliveryFee ?? 0,
      orderDiscount,
      orderDiscountType,
    });
    const status = (ORDER_STATUSES.includes(dto.status as OrderStatus) ? dto.status : 'DRAFT') as OrderStatus;
    const orderCostSettings = await this.prisma.companySettings.findUnique({ where: { companyId }, select: { fixedCostAllocationPercent: true, taxRatePercent: true } });
    const fixedRate = toDecimal(orderCostSettings?.fixedCostAllocationPercent ?? 0).div(100);
    const taxRate = toDecimal(orderCostSettings?.taxRatePercent ?? 0).div(100);
    const profit = money(totals.total.minus(prepared.costTotal).minus(totals.total.times(fixedRate)).minus(totals.total.times(taxRate)));

    // discount attributed to the coupon (order-level discount in excess of per-line discounts)
    let lineDiscounts = money(0);
    for (const l of prepared.pricingLines) lineDiscounts = lineDiscounts.plus(this.pricing.computeLineTotal(l).discount);
    const orderLevelDiscount = money(totals.discountTotal.minus(lineDiscounts));
    const couponDiscountAmount = coupon ? (orderLevelDiscount.isNegative() ? money(0) : orderLevelDiscount) : money(0);

    const created = await this.prisma.$transaction(async (tx) => {
      if (coupon?.singleUse) {
        if (!dto.customerId || coupon.customerId !== dto.customerId) throw new BadRequestException('Este cupom de fidelidade pertence a outro cliente.');
        const consumed = await tx.coupon.updateMany({ where: { id: coupon.id, companyId, singleUse: true, usedAt: null, customerId: dto.customerId }, data: { usedAt: new Date(), active: false } });
        if (!consumed.count) throw new BadRequestException('Este cupom já foi utilizado ou não pertence a este cliente.');
      }
      const orderNumber = await this.nextOrderNumber(tx, companyId);
      const order = await tx.order.create({
        data: {
          companyId,
          orderNumber,
          customerId: dto.customerId,
          responsibleUserId: userId,
          cashSessionId: dto.cashSessionId,
          orderType: dto.orderType === 'DELIVERY' ? 'DELIVERY' : 'PICKUP',
          source: 'INTERNAL',
          status,
          ...(dto.createdAt ? { createdAt: new Date(dto.createdAt) } : {}),
          subtotal: totals.subtotal,
          discountTotal: totals.discountTotal,
          additionsTotal: totals.additionsTotal,
          deliveryFee: totals.deliveryFee,
          total: totals.total,
          costTotal: money(prepared.costTotal),
          profit,
          couponId: coupon?.id ?? null,
          couponCode: coupon?.code ?? null,
          couponDiscountAmount,
          utmSource: dto.utmSource?.trim() || null,
          utmMedium: dto.utmMedium?.trim() || null,
          utmCampaign: dto.utmCampaign?.trim() || null,
          utmContent: dto.utmContent?.trim() || null,
          utmTerm: dto.utmTerm?.trim() || null,
          notes: dto.notes,
          deliveryAddressJson: (dto.deliveryAddress ?? undefined) as Prisma.InputJsonValue,
          deliveryInstructions: dto.deliveryInstructions,
          estimatedDeliveryAt: dto.estimatedDeliveryAt ? new Date(dto.estimatedDeliveryAt) : null,
          idempotencyKey: dto.idempotencyKey ?? null,
          items: { create: prepared.lines },
        },
      });
      if (order.orderType === 'DELIVERY') {
        await tx.delivery.create({
          data: {
            companyId,
            orderId: order.id,
            deliveryFee: totals.deliveryFee,
            instructions: dto.deliveryInstructions,
            addressJson: (dto.deliveryAddress ?? undefined) as Prisma.InputJsonValue,
            estimatedDeliveryAt: order.estimatedDeliveryAt,
            responsibleUserId: userId,
          },
        });
      }
      return order;
    });

    await this.audit.record({
      companyId,
      userId,
      action: 'order.create',
      entityType: 'Order',
      entityId: created.id,
      after: { total: created.total },
    });
    if (DEDUCT_TRIGGER.includes(created.status)) await this.applyInventoryDeduction(companyId, created.id, userId);
    return this.get(companyId, created.id);
  }

  async prepareOrderLines(
    companyId: string,
    items: OrderItemDto[],
    opts: PriceItemsOptions = {},
  ): Promise<{
    lines: Prisma.OrderItemCreateWithoutOrderInput[];
    pricingLines: { unitPrice: Decimal; quantity: Decimal; discount: Decimal; additions: Decimal }[];
    costTotal: Decimal;
    pricedSummaries: Array<{
      name: string;
      quantity: number;
      unitPrice: string;
      additions: string;
      lineTotal: string;
      customizationJson?: Record<string, unknown>;
    }>;
  }> {
    const lines: Prisma.OrderItemCreateWithoutOrderInput[] = [];
    const pricingLines: { unitPrice: Decimal; quantity: Decimal; discount: Decimal; additions: Decimal }[] = [];
    const pricedSummaries: Array<{
      name: string;
      quantity: number;
      unitPrice: string;
      additions: string;
      lineTotal: string;
      customizationJson?: Record<string, unknown>;
    }> = [];
    let costTotal = new Decimal(0);

    for (const item of items) {
      const priced = await this.priceItem(companyId, item, opts);
      const qty = toDecimal(item.quantity);
      const manualAdditions = opts.allowManualAdditions !== false ? toDecimal(item.additions ?? 0) : new Decimal(0);
      const totalAdditions = money(priced.additionsPerUnit.times(qty).plus(manualAdditions));
      const discountVal = opts.allowManualAdditions !== false ? (item.discount ?? 0) : 0;

      const totals = this.pricing.computeLineTotal({
        unitPrice: priced.unitPrice,
        quantity: item.quantity,
        discount: discountVal,
        discountType: item.discountType ?? 'VALUE',
        additions: totalAdditions,
      });

      const unitCost = priced.unitCost;
      costTotal = costTotal.plus(unitCost.times(qty));
      pricingLines.push({
        unitPrice: priced.unitPrice,
        quantity: qty,
        discount: totals.discount,
        additions: totals.additions,
      });

      const customizationVal = priced.customizationJson as Prisma.InputJsonValue | undefined;
      lines.push({
        companyId,
        name: priced.name,
        quantity: item.quantity,
        unitPrice: priced.unitPrice,
        unitCost,
        discount: totals.discount,
        additions: totals.additions,
        total: totals.lineTotal,
        product: priced.productId ? { connect: { id: priced.productId } } : undefined,
        combo: priced.comboId ? { connect: { id: priced.comboId } } : undefined,
        variationId: priced.variationId,
        halfAndHalf: priced.halfAndHalf,
        secondFlavorProductId: priced.secondFlavorProductId ?? null,
        customizationJson: customizationVal,
        notes: item.notes,
        snapshot: {
          create: {
            companyId,
            productId: priced.productId ?? null,
            name: priced.name,
            salePrice: priced.unitPrice,
            cost: unitCost,
            ingredientCost: priced.ingredientCost,
            packagingCost: priced.packagingCost,
            laborCost: priced.laborCost,
            indirectCost: priced.indirectCost,
            customizationJson: customizationVal,
          },
        },
      });

      pricedSummaries.push({
        name: priced.name,
        quantity: item.quantity,
        unitPrice: priced.unitPrice.toFixed(2),
        additions: totals.additions.toFixed(2),
        lineTotal: totals.lineTotal.toFixed(2),
        customizationJson: priced.customizationJson,
      });
    }

    return { lines, pricingLines, costTotal, pricedSummaries };
  }

  async setStatus(companyId: string, userId: string, id: string, status: string): Promise<unknown> {
    if (!ORDER_STATUSES.includes(status as OrderStatus)) throw new BadRequestException(`Status inválido: ${status}`);
    const order = await this.prisma.order.findFirst({ where: { id, companyId } });
    if (!order) throw new NotFoundException('Pedido não encontrado');
    const prev = order.status;
    await this.prisma.order.update({
      where: { id },
      data: {
        status: status as OrderStatus,
        cancelledAt: status === 'CANCELLED' ? new Date() : order.cancelledAt,
      },
    });
    await this.audit.record({
      companyId,
      userId,
      action: 'order.status',
      entityType: 'Order',
      entityId: id,
      before: { status: prev },
      after: { status },
    });
    if (status === 'CANCELLED' && order.inventoryDeducted) await this.reverseInventory(companyId, id, userId);
    if (DEDUCT_TRIGGER.includes(status as OrderStatus) && !order.inventoryDeducted && status !== 'CANCELLED') {
      await this.applyInventoryDeduction(companyId, id, userId);
    }
    return this.get(companyId, id);
  }


  async quoteCoupon(companyId: string, id: string, couponCode: string): Promise<{ couponCode: string; couponDiscountAmount: string; discountTotal: string; total: string }> {
    const order = await this.prisma.order.findFirst({ where: { id, companyId }, include: { items: true } });
    if (!order) throw new NotFoundException('Pedido não encontrado');
    if (order.status === 'CANCELLED') throw new BadRequestException('Pedido cancelado');
    const coupon = await this.resolveCoupon(companyId, couponCode);
    if (!coupon) throw new BadRequestException('Informe um cupom válido');
    if (coupon.singleUse && coupon.customerId !== order.customerId) throw new BadRequestException('Este cupom de fidelidade pertence a outro cliente.');
    const subtotal = toDecimal(order.subtotal);
    const lineDiscounts = order.items.reduce((sum, item) => sum.plus(toDecimal(item.discount)), new Decimal(0));
    let couponDiscount = coupon.type === 'PERCENT' ? money(subtotal.times(toDecimal(coupon.value).div(100))) : money(toDecimal(coupon.value));
    if (couponDiscount.isNegative()) couponDiscount = money(0);
    const discountTotal = money(lineDiscounts.plus(couponDiscount));
    let total = money(subtotal.minus(discountTotal).plus(toDecimal(order.additionsTotal)).plus(toDecimal(order.deliveryFee)));
    if (total.isNegative()) total = money(0);
    return { couponCode: coupon.code, couponDiscountAmount: couponDiscount.toFixed(2), discountTotal: discountTotal.toFixed(2), total: total.toFixed(2) };
  }

  async updateOrder(
    companyId: string,
    userId: string,
    id: string,
    dto: Partial<CreateOrderDto> & { orderDiscountType?: 'VALUE' | 'PERCENT' },
  ): Promise<unknown> {
    const order = await this.prisma.order.findFirst({ where: { id, companyId }, include: { items: true } });
    if (!order) throw new NotFoundException('Pedido não encontrado');
    if (order.status === 'CANCELLED') throw new BadRequestException('Pedido cancelado');
    if (dto.customerId) await this.prisma.customer.findFirstOrThrow({ where: { id: dto.customerId, companyId } });

    let subtotal = new Decimal(0);
    let lineDiscounts = new Decimal(0);
    let additionsTotal = new Decimal(0);
    let costTotal = toDecimal(order.costTotal);

    if (dto.items && dto.items.length) {
      const prepared = await this.prepareOrderLines(companyId, dto.items, {
        enforceAvailability: false,
        allowManualAdditions: true,
        allowNegativeStock: true,
      });
      costTotal = prepared.costTotal;
      const wasDeducted = order.inventoryDeducted;
      if (wasDeducted) await this.reverseInventory(companyId, id, userId);
      await this.prisma.orderItem.deleteMany({ where: { orderId: id } });
      for (const l of prepared.lines) {
        await this.prisma.orderItem.create({
          data: { ...l, orderId: id, order: undefined, companyId } as Prisma.OrderItemUncheckedCreateInput,
        });
      }
      const recreated = await this.prisma.orderItem.findMany({ where: { orderId: id } });
      for (const it of recreated) {
        subtotal = subtotal.plus(toDecimal(it.unitPrice).times(toDecimal(it.quantity)));
        lineDiscounts = lineDiscounts.plus(toDecimal(it.discount));
        additionsTotal = additionsTotal.plus(toDecimal(it.additions));
      }
    } else {
      for (const it of order.items) {
        subtotal = subtotal.plus(toDecimal(it.unitPrice).times(toDecimal(it.quantity)));
        lineDiscounts = lineDiscounts.plus(toDecimal(it.discount));
        additionsTotal = additionsTotal.plus(toDecimal(it.additions));
      }
    }
    subtotal = money(subtotal);
    const deliveryFee = money(dto.deliveryFee ?? order.deliveryFee);
    let orderDiscountAmount = new Decimal(0);
    const providedDiscount = dto.orderDiscount;
    // optional `Coupon` for this order
    let coupon: { id: string; code: string; type: 'VALUE' | 'PERCENT'; value: number; singleUse?: boolean } | null = null;
    if (dto.couponCode !== undefined && dto.couponCode.trim() !== '') coupon = await this.resolveCoupon(companyId, dto.couponCode);
    if (coupon?.singleUse) throw new BadRequestException('Cupons de fidelidade de uso único devem ser aplicados ao criar o pedido.');
    if (providedDiscount !== undefined) {
      orderDiscountAmount =
        dto.orderDiscountType === 'PERCENT'
          ? money(subtotal.times(toDecimal(providedDiscount).div(100)))
          : money(toDecimal(providedDiscount));
    } else if (coupon) {
      // no explicit order-level discount → apply `Coupon` value + type
      orderDiscountAmount =
        (dto.orderDiscountType ?? coupon.type) === 'PERCENT'
          ? money(subtotal.times(toDecimal(coupon.value).div(100)))
          : money(toDecimal(coupon.value));
    } else if (dto.couponCode === undefined) {
      orderDiscountAmount = money(order.discountTotal.minus(lineDiscounts));
    } else {
      orderDiscountAmount = money(0); // `couponCode: ''` clears; `couponCode` set but no coupon match already threw
    }
    const discountTotal = money(lineDiscounts.plus(orderDiscountAmount));
    let total = money(subtotal.minus(discountTotal).plus(additionsTotal).plus(deliveryFee));
    if (total.isNegative()) total = money(0);
    const orderCostSettings = await this.prisma.companySettings.findUnique({
      where: { companyId },
      select: { fixedCostAllocationPercent: true, taxRatePercent: true },
    });
    const fixedRate = toDecimal(orderCostSettings?.fixedCostAllocationPercent ?? 0).div(100);
    const taxRate = toDecimal(orderCostSettings?.taxRatePercent ?? 0).div(100);
    const profit = money(
      total
        .minus(costTotal)
        .minus(total.times(fixedRate))
        .minus(total.times(taxRate)),
    );

    // optional coupon linkage (order-level discount + attribution); `couponCode: ''` clears
    let couponFields: { couponId?: string | null; couponCode?: string | null; couponDiscountAmount?: Decimal } = {};
    if (dto.couponCode !== undefined) { couponFields = { couponId: coupon?.id ?? null, couponCode: coupon?.code ?? null, couponDiscountAmount: coupon ? orderDiscountAmount : money(0) }; }

    await this.prisma.order.update({
      where: { id },
      data: {
        customerId: dto.customerId ?? order.customerId,
        orderType:
          dto.orderType === 'DELIVERY' ? 'DELIVERY' : dto.orderType === 'PICKUP' ? 'PICKUP' : order.orderType,
        notes: dto.notes ?? order.notes,
        deliveryInstructions: dto.deliveryInstructions ?? order.deliveryInstructions,
        subtotal,
        discountTotal,
        additionsTotal: money(additionsTotal),
        deliveryFee,
        total,
        profit,
        costTotal: money(costTotal),
        ...couponFields,
      },
    });
    if (dto.items && dto.items.length && order.inventoryDeducted) {
      await this.applyInventoryDeduction(companyId, id, userId);
    }
    await this.audit.record({ companyId, userId, action: 'order.edit', entityType: 'Order', entityId: id });
    return this.get(companyId, id);
  }

  async duplicate(companyId: string, userId: string, id: string): Promise<unknown> {
    const o = await this.prisma.order.findFirst({ where: { id, companyId }, include: { items: true } });
    if (!o) throw new NotFoundException('Pedido não encontrado');
    const items: OrderItemDto[] = o.items.map((i) => ({
      productId: i.productId ?? undefined,
      comboId: i.comboId ?? undefined,
      variationId: i.variationId ?? undefined,
      name: i.name,
      quantity: toDecimal(i.quantity).toNumber(),
      discount: toDecimal(i.discount).toNumber(),
      additions: toDecimal(i.additions).toNumber(),
      halfAndHalf: i.halfAndHalf,
      secondFlavorProductId: i.secondFlavorProductId ?? undefined,
      customization: i.customizationJson ?? undefined,
      notes: i.notes ?? undefined,
    }));
    return this.create(companyId, userId, {
      customerId: o.customerId ?? undefined,
      orderType: o.orderType,
      orderDiscount: toDecimal(o.discountTotal).toNumber(),
      deliveryFee: toDecimal(o.deliveryFee).toNumber(),
      notes: o.notes ?? undefined,
      status: 'DRAFT',
      items,
    });
  }

  async get(companyId: string, id: string): Promise<unknown> {
    return this.prisma.order.findFirstOrThrow({
      where: { id, companyId },
      include: { items: { include: { snapshot: true } }, payments: true, refunds: true, delivery: true, customer: true },
    });
  }

  /**
   * Returns the per-unit recipe cost of ingredients identified as sache/sachê.
   * The cost comes directly from the product's technical sheet and its current
   * ingredient average costs, respecting recipe yield and waste factor.
   */
  private async getSachetCostPerUnit(companyId: string, productId: string): Promise<Decimal> {
    const recipe = await this.prisma.recipe.findFirst({
      where: { companyId, productId },
      include: { items: { include: { ingredient: true } } },
    });
    if (!recipe || toDecimal(recipe.yieldQuantity).lte(0)) return new Decimal(0);

    const sacheItems = recipe.items.filter((entry) =>
      /sach[eê]|sachet/i.test(entry.ingredient.name.normalize('NFD').replace(/[\\u0300-\\u036f]/g, '')),
    );
    const sacheRecipeCost = sacheItems.reduce((total, entry) => {
      const waste = new Decimal(1).plus(toDecimal(entry.wasteFactorPercent).div(100));
      return total.plus(toDecimal(entry.quantity).times(waste).times(toDecimal(entry.ingredient.averageCost)));
    }, new Decimal(0));

    return sacheRecipeCost.div(toDecimal(recipe.yieldQuantity));
  }

  async priceItem(companyId: string, item: OrderItemDto, opts: PriceItemsOptions = {}): Promise<PricedItemResult> {
    if (item.comboId) {
      return this.priceComboItem(companyId, item, opts);
    }

    if (!item.productId) {
      if (opts.enforceAvailability) throw new BadRequestException('Item inválido: produto ou combo obrigatório.');
      return {
        name: item.name ?? 'Item',
        unitPrice: money(item.additions ?? 0),
        unitCost: new Decimal(0),
        additionsPerUnit: new Decimal(0),
        ingredientCost: new Decimal(0),
        packagingCost: new Decimal(0),
        laborCost: new Decimal(0),
        indirectCost: new Decimal(0),
        customizationJson: (item.customization as Record<string, unknown> | undefined) ?? undefined,
        halfAndHalf: false,
      };
    }

    const product = await this.prisma.product.findFirst({
      where: {
        id: item.productId,
        companyId,
        deletedAt: null,
        ...(opts.enforceAvailability ? { active: true } : {}),
      },
      include: { variations: { where: { active: true } }, options: { where: { active: true } } },
    });
    if (!product) throw new BadRequestException(`Produto não encontrado: ${item.productId}`);
    if (opts.enforceAvailability && !product.available) {
      throw new BadRequestException(`Produto indisponível no momento: ${product.name}`);
    }

    if (opts.enforceAvailability && !opts.allowNegativeStock && product.trackStock) {
      const inv = await this.prisma.inventory.findFirst({ where: { companyId, productId: product.id } });
      const required = toDecimal(item.quantity);
      if (inv && inv.currentQuantity.lt(required)) {
        throw new BadRequestException(`Estoque insuficiente para ${product.name}`);
      }
    }

    const variation = item.variationId
      ? product.variations.find((v) => v.id === item.variationId) ?? null
      : null;
    if (item.variationId && !variation) {
      throw new BadRequestException(`Variação inválida para o produto ${product.name}`);
    }

    // Validate structured product options (required/min/max/deltas)
    const optionEval = this.evaluateProductOptions(
      product.name,
      product.allowsAddons,
      product.options,
      item.selectedOptions,
      opts.enforceAvailability ?? false,
    );

    let unitPrice = product.salePrice.plus(variation?.priceDelta ?? 0);
    let unitCost = product.totalCost.plus(variation?.costDelta ?? 0).plus(optionEval.costDeltaPerUnit);

    if (item.halfAndHalf && item.secondFlavorProductId) {
      if (opts.enforceAvailability && !product.supportsHalfAndHalf) {
        throw new BadRequestException(`${product.name} não aceita pedido meio a meio`);
      }
      const second = await this.prisma.product.findFirst({
        where: {
          id: item.secondFlavorProductId,
          companyId,
          deletedAt: null,
          ...(opts.enforceAvailability ? { active: true } : {}),
        },
        include: { variations: { where: { active: true } } },
      });
      if (!second) throw new BadRequestException('Segundo sabor não encontrado');
      if (opts.enforceAvailability && (!second.available || !second.supportsHalfAndHalf)) {
        throw new BadRequestException(`Segundo sabor indisponível para meio a meio: ${second.name}`);
      }
      if (opts.enforceAvailability && !opts.allowNegativeStock && second.trackStock) {
        const inv2 = await this.prisma.inventory.findFirst({ where: { companyId, productId: second.id } });
        if (inv2 && inv2.currentQuantity.lt(toDecimal(item.quantity).times(new Decimal('0.5')))) {
          throw new BadRequestException(`Estoque insuficiente para ${second.name}`);
        }
      }

      let secondPrice = second.salePrice;
      let secondCost = second.totalCost;
      if (variation) {
        const sameGroupVars = second.variations.filter(
          (v) => v.name.trim().toLowerCase() === variation.name.trim().toLowerCase(),
        );
        if (sameGroupVars.length > 0) {
          const matching = sameGroupVars.find(
            (v) => v.value.trim().toLowerCase() === variation.value.trim().toLowerCase(),
          );
          if (!matching) {
            throw new BadRequestException(
              `${second.name} não é compatível com ${variation.name}: ${variation.value}`,
            );
          }
          secondPrice = secondPrice.plus(matching.priceDelta);
          secondCost = secondCost.plus(matching.costDelta);
        } else {
          // If second flavor has no size variations configured, mirror selected size delta
          secondPrice = secondPrice.plus(variation.priceDelta);
          secondCost = secondCost.plus(variation.costDelta);
        }
      }

      const hh = this.halfAndHalf.calculate({
        flavorA: { productId: product.id, sellingPrice: unitPrice, productionCost: product.totalCost.plus(variation?.costDelta ?? 0) },
        flavorB: { productId: second.id, sellingPrice: secondPrice, productionCost: secondCost },
      });
      unitPrice = hh.sellingPrice;
      unitCost = hh.productionCost.plus(optionEval.costDeltaPerUnit);
      if (item.wantsSache === false) {
        const sacheCostA = await this.getSachetCostPerUnit(companyId, product.id);
        const sachetCostB = await this.getSachetCostPerUnit(companyId, second.id);
        const averageSachetCost = sacheCostA.plus(sachetCostB).div(2);
        unitCost = unitCost.minus(averageSachetCost).lt(0) ? new Decimal(0) : unitCost.minus(averageSachetCost);
      }

      const customizationJson: Record<string, unknown> = {
        ...(typeof item.customization === 'object' && item.customization ? (item.customization as Record<string, unknown>) : {}),
        ...(item.wantsSache !== undefined ? { wantsSache: item.wantsSache } : {}),
        halfAndHalf: true,
        flavorA: { id: product.id, name: product.name },
        flavorB: { id: second.id, name: second.name },
        ...(variation ? { variation: { id: variation.id, name: variation.name, value: variation.value } } : {}),
        ...(optionEval.selectedSummary.length ? { selectedOptions: optionEval.selectedSummary } : {}),
      };

      return {
        name: variation
          ? `${product.name} / ${second.name} (${variation.value})`
          : `${product.name} / ${second.name}`,
        unitPrice,
        unitCost,
        additionsPerUnit: optionEval.priceDeltaPerUnit,
        ingredientCost: unitCost,
        packagingCost: new Decimal(0),
        laborCost: new Decimal(0),
        indirectCost: new Decimal(0),
        customizationJson,
        productId: product.id,
        variationId: variation?.id,
        halfAndHalf: true,
        secondFlavorProductId: second.id,
      };
    }

    const customizationJson =
      variation || optionEval.selectedSummary.length || item.customization || item.wantsSache !== undefined
        ? {
            ...(typeof item.customization === 'object' && item.customization
              ? (item.customization as Record<string, unknown>)
              : {}),
            ...(item.wantsSache !== undefined ? { wantsSache: item.wantsSache } : {}),
            ...(variation ? { variation: { id: variation.id, name: variation.name, value: variation.value } } : {}),
            ...(optionEval.selectedSummary.length ? { selectedOptions: optionEval.selectedSummary } : {}),
          }
        : undefined;

    if (item.wantsSache === false) {
      const sacheCost = await this.getSachetCostPerUnit(companyId, product.id);
      unitCost = unitCost.minus(sacheCost).lt(0) ? new Decimal(0) : unitCost.minus(sacheCost);
    }

    return {
      name: variation ? `${product.name} (${variation.value})` : product.name,
      unitPrice: money(unitPrice),
      unitCost,
      additionsPerUnit: optionEval.priceDeltaPerUnit,
      ingredientCost: item.wantsSache === false
        ? (toDecimal(product.ingredientCost).minus(await this.getSachetCostPerUnit(companyId, product.id)).lt(0)
            ? new Decimal(0)
            : toDecimal(product.ingredientCost).minus(await this.getSachetCostPerUnit(companyId, product.id)))
        : product.ingredientCost,
      packagingCost: product.packagingCost,
      laborCost: product.laborCost,
      indirectCost: product.indirectCost,
      customizationJson,
      productId: product.id,
      variationId: variation?.id,
      halfAndHalf: false,
    };
  }

  private async priceComboItem(companyId: string, item: OrderItemDto, opts: PriceItemsOptions): Promise<PricedItemResult> {
    const combo = await this.prisma.combo.findFirst({
      where: {
        id: item.comboId,
        companyId,
        deletedAt: null,
        ...(opts.enforceAvailability ? { active: true } : {}),
      },
      include: {
        items: {
          include: {
            product: {
              include: {
                variations: { where: { active: true } },
                options: { where: { active: true } },
              },
            },
          },
        },
      },
    });
    if (!combo) throw new BadRequestException(`Combo não encontrado: ${item.comboId}`);
    if (!combo.items.length) throw new BadRequestException(`Combo sem itens configurados: ${combo.name}`);

    const configuredGroups = Array.isArray(combo.choiceGroupsJson) ? combo.choiceGroupsJson as Array<{ id: string; name: string; required?: boolean; minSelect?: number; maxSelect?: number; productIds?: string[] }> : [];
    const groupSelections = item.comboGroupSelections ?? [];
    const selectedByGroup = new Map(groupSelections.map((g) => [g.groupId, g.productIds ?? []]));
    const validGroupIds = new Set(configuredGroups.map((g) => g.id));
    for (const selection of groupSelections) if (!validGroupIds.has(selection.groupId)) throw new BadRequestException('Grupo de escolha inválido para este combo.');
    for (const group of configuredGroups) {
      const selected = selectedByGroup.get(group.id) ?? [];
      const min = Math.max(0, Number(group.minSelect ?? (group.required ? 1 : 0)));
      const max = Math.max(min, Number(group.maxSelect ?? 1));
      if (opts.enforceAvailability && selected.length < min) throw new BadRequestException(`Selecione ao menos ${min} opção(ões) em "${group.name}".`);
      if (selected.length > max) throw new BadRequestException(`Selecione no máximo ${max} opção(ões) em "${group.name}".`);
      if (selected.some((id) => !(group.productIds ?? []).includes(id))) throw new BadRequestException(`Opção inválida no grupo "${group.name}".`);
    }
    const groupedIds = groupSelections.flatMap((g) => g.productIds ?? []);
    const selectedOptionalSet = new Set([...(item.comboSelectedProductIds ?? []), ...groupedIds]);
    // Reject unknown optional selections
    const validOptionalIds = new Set(combo.items.filter((ci) => ci.optional).map((ci) => ci.productId));
    for (const pid of selectedOptionalSet) {
      if (!validOptionalIds.has(pid)) {
        throw new BadRequestException('Item opcional inválido para este combo.');
      }
    }

    const includedItems = combo.items.filter((ci) => !ci.optional || selectedOptionalSet.has(ci.productId));
    if (!includedItems.length) throw new BadRequestException(`Nenhum item válido selecionado no combo ${combo.name}`);

    const customByProduct = new Map((item.comboItemCustomizations ?? []).map((c) => [c.productId, c]));
    let extraAdditionsPerUnit = new Decimal(0);
    let extraCostPerUnit = new Decimal(0);
    let comboIngredientCost = new Decimal(0);
    let comboPackagingCost = new Decimal(0);
    let comboLaborCost = new Decimal(0);
    let comboIndirectCost = new Decimal(0);
    const comboComponents: Array<{
      productId: string;
      name: string;
      quantity: string;
      optional: boolean;
      variation?: { id: string; name: string; value: string };
      selectedOptions?: unknown[];
    }> = [];

    for (const ci of includedItems) {
      const prod = ci.product;
      if (!prod || prod.deletedAt || (opts.enforceAvailability && (!prod.active || !prod.available))) {
        throw new BadRequestException(`Item do combo indisponível: ${prod?.name ?? ci.productId}`);
      }
      if (opts.enforceAvailability && !opts.allowNegativeStock && prod.trackStock) {
        const inv = await this.prisma.inventory.findFirst({ where: { companyId, productId: prod.id } });
        const needed = toDecimal(ci.quantity).times(toDecimal(item.quantity));
        if (inv && inv.currentQuantity.lt(needed)) {
          throw new BadRequestException(`Estoque insuficiente para ${prod.name}`);
        }
      }

      const componentQuantity = toDecimal(ci.quantity);
      comboIngredientCost = comboIngredientCost.plus(toDecimal(prod.ingredientCost).times(componentQuantity));
      comboPackagingCost = comboPackagingCost.plus(toDecimal(prod.packagingCost).times(componentQuantity));
      comboLaborCost = comboLaborCost.plus(toDecimal(prod.laborCost).times(componentQuantity));
      comboIndirectCost = comboIndirectCost.plus(toDecimal(prod.indirectCost).times(componentQuantity));

      const cust = customByProduct.get(prod.id);
      let varObj: { id: string; name: string; value: string } | undefined;
      if (cust?.variationId) {
        const foundVar = prod.variations.find((v) => v.id === cust.variationId);
        if (!foundVar) throw new BadRequestException(`Variação inválida para ${prod.name} no combo`);
        extraAdditionsPerUnit = extraAdditionsPerUnit.plus(toDecimal(foundVar.priceDelta).times(toDecimal(ci.quantity)));
        extraCostPerUnit = extraCostPerUnit.plus(toDecimal(foundVar.costDelta).times(toDecimal(ci.quantity)));
        varObj = { id: foundVar.id, name: foundVar.name, value: foundVar.value };
      }

      const optEval = this.evaluateProductOptions(
        prod.name,
        prod.allowsAddons,
        prod.options,
        cust?.selectedOptions,
        opts.enforceAvailability ?? false,
      );
      extraAdditionsPerUnit = extraAdditionsPerUnit.plus(optEval.priceDeltaPerUnit.times(toDecimal(ci.quantity)));
      if (ci.optional) extraAdditionsPerUnit = extraAdditionsPerUnit.plus(toDecimal(ci.priceDelta ?? 0).times(toDecimal(ci.quantity)));
      extraCostPerUnit = extraCostPerUnit.plus(optEval.costDeltaPerUnit.times(toDecimal(ci.quantity)));

      comboComponents.push({
        productId: prod.id,
        name: prod.name,
        quantity: ci.quantity.toString(),
        optional: ci.optional,
        ...(ci.optional ? { priceDelta: money(ci.priceDelta ?? 0).toFixed(2) } : {}),
        ...(varObj ? { variation: varObj } : {}),
        ...(optEval.selectedSummary.length ? { selectedOptions: optEval.selectedSummary } : {}),
      });
    }

    const comboCalc = this.getComboPricing().calculate(
      includedItems.map((ci) => ({
        unitPrice: groupSelections.some((group) => (group.productIds ?? []).includes(ci.productId)) ? money(0) : ci.product.salePrice,
        unitCost: ci.product.totalCost,
        quantity: ci.quantity,
        optional: false,
      })),
      { comboPrice: combo.comboPrice, discountPercent: combo.discountPercent, includeOptional: true },
    );

    // Keep the combo's cost breakdown aligned with the component products'
    // technical sheets. Variation/add-on cost deltas are production costs.
    comboIngredientCost = comboIngredientCost.plus(extraCostPerUnit);
    let comboCost = money(comboIngredientCost.plus(comboPackagingCost).plus(comboLaborCost).plus(comboIndirectCost));
    if (item.wantsSache === false) {
      let sacheCost = new Decimal(0);
      for (const ci of includedItems) {
        sacheCost = sacheCost.plus(
          (await this.getSachetCostPerUnit(companyId, ci.productId)).times(toDecimal(ci.quantity)),
        );
      }
      const deduction = Decimal.min(sacheCost, comboIngredientCost);
      comboIngredientCost = money(comboIngredientCost.minus(deduction));
      comboCost = money(comboCost.minus(deduction));
    }

    return {
      name: combo.name,
      unitPrice: comboCalc.comboPrice,
      unitCost: comboCost,
      additionsPerUnit: money(extraAdditionsPerUnit),
      ingredientCost: money(comboIngredientCost),
      packagingCost: money(comboPackagingCost),
      laborCost: money(comboLaborCost),
      indirectCost: money(comboIndirectCost),
      customizationJson: {
        ...(typeof item.customization === 'object' && item.customization ? item.customization as Record<string, unknown> : {}),
        ...(item.wantsSache !== undefined ? { wantsSache: item.wantsSache } : {}),
        isCombo: true,
        comboId: combo.id,
        ...(combo.anchorProductId ? { anchorProductId: combo.anchorProductId } : {}),
        ...(groupSelections.length ? { comboGroupSelections: groupSelections } : {}),
        comboComponents,
      },
      comboId: combo.id,
      halfAndHalf: false,
    };
  }

  private evaluateProductOptions(
    productName: string,
    allowsAddons: boolean,
    activeOptions: Array<{
      id: string;
      name: string;
      type: string;
      valuesJson: Prisma.JsonValue | null;
      priceDelta: Prisma.Decimal;
      costDelta: Prisma.Decimal;
      required: boolean;
      minSelect: number;
      maxSelect: number;
    }>,
    selectedOptions: SelectedProductOptionDto[] | undefined,
    enforceRequired: boolean,
  ): {
    priceDeltaPerUnit: Decimal;
    costDeltaPerUnit: Decimal;
    selectedSummary: Array<{
      optionId: string;
      name: string;
      type: string;
      values: string[];
      quantity: number;
      priceDelta: string;
    }>;
  } {
    const selections = selectedOptions ?? [];
    const byId = new Map(activeOptions.map((o) => [o.id, o]));
    const selMap = new Map<string, SelectedProductOptionDto>();
    for (const sel of selections) {
      const opt = byId.get(sel.optionId);
      if (!opt) {
        throw new BadRequestException(`Opção inválida para ${productName}: ${sel.optionId}`);
      }
      if (!allowsAddons && opt.type === 'ADDON') {
        throw new BadRequestException(`${productName} não permite adicionais`);
      }
      if (selMap.has(sel.optionId)) {
        throw new BadRequestException(`Opção duplicada: ${opt.name}`);
      }
      selMap.set(sel.optionId, sel);
    }

    let priceDeltaPerUnit = new Decimal(0);
    let costDeltaPerUnit = new Decimal(0);
    const selectedSummary: Array<{
      optionId: string;
      name: string;
      type: string;
      values: string[];
      quantity: number;
      priceDelta: string;
    }> = [];

    for (const opt of activeOptions) {
      const sel = selMap.get(opt.id);
      const rawValues = Array.isArray(opt.valuesJson) ? (opt.valuesJson as unknown as OptionValueEntry[]) : [];
      const effectiveMin = opt.minSelect > 0 ? opt.minSelect : opt.required ? 1 : 0;
      const effectiveMax = Math.max(opt.maxSelect || 1, effectiveMin || 1);

      if (rawValues.length > 0) {
        const chosenValues = sel?.values ?? [];
        if (enforceRequired && chosenValues.length < effectiveMin) {
          throw new BadRequestException(
            `Selecione ao menos ${effectiveMin} opção(ões) em "${opt.name}" para ${productName}`,
          );
        }
        if (chosenValues.length > effectiveMax) {
          throw new BadRequestException(
            `Selecione no máximo ${effectiveMax} opção(ões) em "${opt.name}" para ${productName}`,
          );
        }
        if (chosenValues.length > 0) {
          const valMap = new Map(rawValues.map((v) => [v.value, v]));
          let optPrice = new Decimal(0);
          for (const val of chosenValues) {
            const entry = valMap.get(val);
            if (!entry) {
              throw new BadRequestException(`Valor inválido "${val}" em "${opt.name}"`);
            }
            const p = toDecimal(entry.priceDelta ?? opt.priceDelta ?? 0);
            const c = toDecimal(entry.costDelta ?? opt.costDelta ?? 0);
            optPrice = optPrice.plus(p);
            costDeltaPerUnit = costDeltaPerUnit.plus(c);
          }
          priceDeltaPerUnit = priceDeltaPerUnit.plus(optPrice);
          selectedSummary.push({
            optionId: opt.id,
            name: opt.name,
            type: opt.type,
            values: chosenValues,
            quantity: chosenValues.length,
            priceDelta: money(optPrice).toFixed(2),
          });
        }
      } else {
        // Single toggle/quantity option without valuesJson
        const qty = sel ? Math.max(1, Math.floor(sel.quantity ?? 1)) : 0;
        if (enforceRequired && effectiveMin > 0 && qty < effectiveMin) {
          throw new BadRequestException(`A opção "${opt.name}" é obrigatória para ${productName}`);
        }
        if (qty > effectiveMax) {
          throw new BadRequestException(`Quantidade máxima para "${opt.name}" é ${effectiveMax}`);
        }
        if (qty > 0) {
          const optPrice = toDecimal(opt.priceDelta).times(qty);
          const optCost = toDecimal(opt.costDelta).times(qty);
          priceDeltaPerUnit = priceDeltaPerUnit.plus(optPrice);
          costDeltaPerUnit = costDeltaPerUnit.plus(optCost);
          selectedSummary.push({
            optionId: opt.id,
            name: opt.name,
            type: opt.type,
            values: [opt.name],
            quantity: qty,
            priceDelta: money(optPrice).toFixed(2),
          });
        }
      }
    }

    return {
      priceDeltaPerUnit: money(priceDeltaPerUnit),
      costDeltaPerUnit,
      selectedSummary,
    };
  }

  async applyInventoryDeduction(companyId: string, orderId: string, operatorId?: string, existingTx?: Prisma.TransactionClient): Promise<void> {
    const readDb: Prisma.TransactionClient | PrismaService = existingTx ?? this.prisma;
    const order = await readDb.order.findFirst({ where: { id: orderId, companyId }, include: { items: true } }); if (!order || order.inventoryDeducted || order.status === 'CANCELLED') return;

    // Expand rich composition snapshots (combo components, half-and-half, selected add-ons) into atomic recipe units.
    type ComboComponentSnap = { productId?: string; quantity?: string | number; selectedOptions?: unknown[]; variation?: unknown };
    const expandedInputs: { productId: string | null; quantity: ReturnType<typeof toDecimal>; halfAndHalf?: boolean; secondFlavorProductId?: string | null }[] = [];
    for (const i of order.items) {
      const custom = (i.customizationJson ?? undefined) as { isCombo?: boolean; comboComponents?: ComboComponentSnap[] } | undefined;
      if (custom?.isCombo && Array.isArray(custom.comboComponents)) {
        // COMBO: deduct each included component (fixed + selected optional + choice) once, times its per-combo quantity.
        for (const c of custom.comboComponents) {
          if (!c?.productId) continue;
          const perComboQty = toDecimal((c.quantity ?? 1) as string | number);
          expandedInputs.push({ productId: c.productId, quantity: toDecimal(i.quantity).times(perComboQty) });
        }
      } else if (i.productId && i.halfAndHalf && i.secondFlavorProductId) {
        // half-and-half handled by InventoryDeductionService (0.5x per flavor + shared merge); preserve productId + second
        expandedInputs.push({ productId: i.productId, quantity: i.quantity, halfAndHalf: true, secondFlavorProductId: i.secondFlavorProductId });
      } else {
        expandedInputs.push({ productId: i.productId, quantity: i.quantity });
      }
    }

    const productIds = [...new Set(expandedInputs.map((i) => i.productId).filter((x): x is string => !!x))];
    // include second-flavor recipes for half-and-half
    const secondIds = expandedInputs.map((i) => i.secondFlavorProductId).filter((x): x is string => !!x);
    const recipeProductIds = [...new Set([...productIds, ...secondIds])];
    const recipes = await readDb.recipe.findMany({ where: { companyId, productId: { in: recipeProductIds } }, include: { items: true } });
    const recipesByProduct = new Map<string, RecipeDefinition>();
    for (const r of recipes) recipesByProduct.set(r.productId, { yieldQuantity: r.yieldQuantity, items: r.items.map((i) => ({ ingredientId: i.ingredientId, quantity: i.quantity, wasteFactorPercent: i.wasteFactorPercent })) });
    const tracked = await readDb.product.findMany({ where: { companyId, id: { in: productIds }, trackStock: true }, select: { id: true } }); const trackedSet = new Set(tracked.map((p) => p.id));
    const plan = this.inventory.computeRequiredQuantities(expandedInputs, recipesByProduct, { trackProductStock: (pid) => trackedSet.has(pid) });

    const apply = async (tx: Prisma.TransactionClient): Promise<void> => {
      // Claim atomically so concurrent requests cannot deduct the same order twice.
      const claim = await tx.order.updateMany({
        where: { id: orderId, companyId, inventoryDeducted: false },
        data: { inventoryDeducted: true },
      });
      if (claim.count === 0) return;

      // Fetch all affected inventory rows in one query instead of issuing a lookup
      // for every recipe component. This keeps retroactive orders with many items
      // from exhausting the interactive transaction timeout.
      const inventoryRows = await tx.inventory.findMany({
        where: {
          companyId,
          OR: [
            ...(plan.ingredients.length ? [{ ingredientId: { in: plan.ingredients.map((item) => item.ingredientId) } }] : []),
            ...(plan.products.length ? [{ productId: { in: plan.products.map((item) => item.productId) } }] : []),
          ],
        },
      });
      const byIngredient = new Map(inventoryRows.filter((row) => row.ingredientId).map((row) => [row.ingredientId!, row]));
      const byProduct = new Map(inventoryRows.filter((row) => row.productId).map((row) => [row.productId!, row]));
      const movements: Prisma.InventoryMovementCreateManyInput[] = [];

      for (const item of plan.ingredients) {
        const inv = byIngredient.get(item.ingredientId);
        if (!inv) continue;
        const newQty = inv.currentQuantity.minus(item.quantity);
        await tx.inventory.update({ where: { id: inv.id }, data: { currentQuantity: newQty } });
        movements.push({
          companyId, inventoryId: inv.id, type: 'ORDER_DEDUCTION',
          quantity: item.quantity.neg(), balanceAfter: newQty, unitCost: inv.unitCost,
          referenceType: 'ORDER', referenceId: orderId, operatorId,
          reason: `Pedido ${order.orderNumber}`,
        });
      }

      for (const item of plan.products) {
        const inv = byProduct.get(item.productId);
        if (!inv) continue;
        const newQty = inv.currentQuantity.minus(item.quantity);
        await tx.inventory.update({ where: { id: inv.id }, data: { currentQuantity: newQty } });
        movements.push({
          companyId, inventoryId: inv.id, type: 'ORDER_DEDUCTION',
          quantity: item.quantity.neg(), balanceAfter: newQty, unitCost: inv.unitCost,
          referenceType: 'ORDER', referenceId: orderId, operatorId,
          reason: `Pedido ${order.orderNumber}`,
        });
      }

      if (movements.length) await tx.inventoryMovement.createMany({ data: movements });
    };

    if (existingTx) {
      await apply(existingTx);
    } else {
      await this.prisma.$transaction(apply, { maxWait: 10000, timeout: 30000 });
    }
  }

  async reverseInventory(companyId: string, orderId: string, operatorId?: string): Promise<void> {
    const order = await this.prisma.order.findFirst({ where: { id: orderId, companyId } });
    if (!order || !order.inventoryDeducted) return;
    const movements = await this.prisma.inventoryMovement.findMany({
      where: { companyId, referenceType: 'ORDER', referenceId: orderId, type: 'ORDER_DEDUCTION' },
    });
    await this.prisma.$transaction(async (tx) => {
      for (const m of movements) {
        const inv = await tx.inventory.findUnique({ where: { id: m.inventoryId } });
        if (!inv) continue;
        const restored = m.quantity.neg();
        const newQty = inv.currentQuantity.plus(restored);
        await tx.inventory.update({ where: { id: inv.id }, data: { currentQuantity: newQty } });
        await tx.inventoryMovement.create({
          data: {
            companyId,
            inventoryId: inv.id,
            type: 'RETURN',
            quantity: restored,
            balanceAfter: newQty,
            unitCost: inv.unitCost,
            referenceType: 'ORDER_CANCEL',
            referenceId: orderId,
            operatorId,
            reason: `Cancelamento pedido ${order.orderNumber}`,
          },
        });
      }
      await tx.order.update({ where: { id: orderId }, data: { inventoryDeducted: false } });
    });
  }

  async nextOrderNumber(tx: Prisma.TransactionClient, companyId: string): Promise<string> {
    for (let attempt = 0; attempt < 20; attempt++) {
      const n = generateOrderNumber5();
      const clash = await tx.order.findFirst({ where: { companyId, orderNumber: n }, select: { id: true } });
      if (!clash) return n;
    }
    throw new BadRequestException('Could not allocate order number');
  }
}
