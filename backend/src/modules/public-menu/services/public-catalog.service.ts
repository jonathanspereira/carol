import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PaymentMethod } from '@prisma/client';
import { PrismaService } from '../../../database/prisma.service';
import { ComboPricingService } from '../../combos/services/combo-pricing.service';
import { OrderPricingService } from '../../pricing/services/order-pricing.service';
import { OrderService } from '../../orders/services/order.service';
import { PublicOrderItemDto, PublicQuoteDto } from '../dto/public-menu.dto';
import { StoreHoursService, StoreOperatingStatus } from './store-hours.service';
import { Decimal, money, toDecimal } from '../../../common/utils/money';

function parseDeliveryAreas(raw: unknown): Array<{ name: string; fee: number }> {
  if (!Array.isArray(raw)) return [];
  const out: Array<{ name: string; fee: number }> = [];
  for (const item of raw) { if (!item || typeof item !== 'object') continue; const rec = item as Record<string, unknown>; const name = String(rec.name ?? rec.neighborhood ?? '').trim(); const fee = Number(rec.fee ?? rec.taxa ?? 0); if (name && Number.isFinite(fee) && fee >= 0) out.push({ name, fee }); }
  return out;
}

const DEFAULT_PUBLIC_PAYMENT_METHODS: PaymentMethod[] = ['PIX', 'CASH', 'DEBIT_CARD', 'CREDIT_CARD'];
const VALID_METHODS = new Set<PaymentMethod>(DEFAULT_PUBLIC_PAYMENT_METHODS);

export interface ResolvedMenuContext {
  companyId: string;
  slug: string;
  settings: {
    businessName: string;
    logoUrl: string | null;
    bannerUrl: string | null;
    publicDescription: string | null;
    contactPhone: string | null;
    whatsappNumber: string | null;
    publicAddress: string | null;
    currency: string;
    timezone: string;
    locale: string;
    deliveryEnabled: boolean;
    pickupEnabled: boolean;
    minimumOrderAmount: Decimal;
    defaultDeliveryFee: Decimal;
    freeDeliveryThreshold: Decimal | null;
    estimatedPrepMinutes: number;
    acceptingPublicOrders: boolean;
    storePaused: boolean;
    storePauseReason: string | null;
    deliveryAreasJson?: unknown;
    allowNegativeStock: boolean;
    deductInventoryOnStatus: string;
  };
  acceptedPaymentMethods: PaymentMethod[];
  operatingStatus: StoreOperatingStatus;
}

@Injectable()
export class PublicCatalogService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storeHours: StoreHoursService,
    private readonly comboPricing: ComboPricingService,
    private readonly orderPricing: OrderPricingService,
    private readonly orders: OrderService,
  ) {}

  async resolveMenuContext(rawSlug: string): Promise<ResolvedMenuContext> {
    const slug = rawSlug.trim().toLowerCase();
    if (!slug) throw new NotFoundException('Cardápio não encontrado');

    const settings = await this.prisma.companySettings.findFirst({
      where: { publicMenuSlug: slug },
      include: {
        company: {
          select: { id: true, name: true, active: true, deletedAt: true, timezone: true, currency: true },
        },
      },
    });

    if (!settings || !settings.company || !settings.company.active || settings.company.deletedAt || !settings.publicMenuEnabled) {
      throw new NotFoundException('Cardápio não encontrado ou indisponível');
    }

    const timezone = settings.timezone || settings.company.timezone || 'America/Recife';
    const operatingStatus = this.storeHours.evaluate({
      publicMenuEnabled: settings.publicMenuEnabled,
      acceptingPublicOrders: settings.acceptingPublicOrders,
      storePaused: settings.storePaused,
      storePauseReason: settings.storePauseReason,
      businessHoursJson: settings.businessHoursJson,
      closedDatesJson: (settings as unknown as { closedDatesJson?: unknown }).closedDatesJson ?? null,
      timezone,
    });

    const acceptedPaymentMethods = this.extractPaymentMethods(settings.paymentMethodsJson);

    return {
      companyId: settings.companyId,
      slug,
      settings: {
        businessName: settings.businessName || settings.company.name,
        logoUrl: settings.logoUrl,
        bannerUrl: settings.bannerUrl,
        publicDescription: settings.publicDescription,
        contactPhone: settings.contactPhone,
        whatsappNumber: settings.whatsappNumber,
        publicAddress: settings.publicAddress || settings.address,
        currency: settings.currency || settings.company.currency || 'BRL',
        timezone,
        locale: settings.locale || 'pt-BR',
        deliveryEnabled: settings.deliveryEnabled,
        pickupEnabled: settings.pickupEnabled,
        minimumOrderAmount: money(settings.minimumOrderAmount),
        defaultDeliveryFee: money(settings.defaultDeliveryFee),
        freeDeliveryThreshold: settings.freeDeliveryThreshold != null ? money(settings.freeDeliveryThreshold) : null,
        estimatedPrepMinutes: settings.estimatedPrepMinutes,
        deliveryAreasJson: (settings as unknown as { deliveryAreasJson?: unknown }).deliveryAreasJson ?? null,
        acceptingPublicOrders: settings.acceptingPublicOrders,
        storePaused: settings.storePaused,
        storePauseReason: settings.storePauseReason,
        allowNegativeStock: settings.allowNegativeStock,
        deductInventoryOnStatus: settings.deductInventoryOnStatus,
      },
      acceptedPaymentMethods,
      operatingStatus,
    };
  }

  async getPublicMenu(slug: string) {
    const ctx = await this.resolveMenuContext(slug);
    const { companyId, settings } = ctx;

    const [categories, products, combos] = await Promise.all([
      this.prisma.category.findMany({
        where: { companyId, type: 'PRODUCT', active: true, deletedAt: null },
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
        select: { id: true, name: true, slug: true, color: true, sortOrder: true },
      }),
      this.prisma.product.findMany({
        where: { companyId, active: true, deletedAt: null },
        orderBy: { name: 'asc' },
        include: {
          category: { select: { id: true, name: true, active: true, deletedAt: true } },
          variations: { where: { active: true }, orderBy: { priceDelta: 'asc' } },
          options: { where: { active: true }, orderBy: { createdAt: 'asc' } },
          inventory: { select: { currentQuantity: true } },
        },
      }),
      this.prisma.combo.findMany({
        where: { companyId, active: true, deletedAt: null },
        orderBy: { name: 'asc' },
        include: {
          items: {
            include: {
              product: {
                include: {
                  variations: { where: { active: true }, orderBy: { priceDelta: 'asc' } },
                  options: { where: { active: true }, orderBy: { createdAt: 'asc' } },
                  inventory: { select: { currentQuantity: true } },
                },
              },
            },
          },
        },
      }),
    ]);

    const visibleProducts = products
      .filter((p) => !p.category || (p.category.active && !p.category.deletedAt))
      .map((p) => this.serializePublicProduct(p, settings.allowNegativeStock));

    const publicCombos = combos.map((c) => {
      const calc = this.comboPricing.calculate(
        c.items.map((ci) => ({
          unitPrice: ci.product.salePrice,
          unitCost: 0,
          quantity: ci.quantity,
          optional: ci.optional,
        })),
        { comboPrice: c.comboPrice, discountPercent: c.discountPercent, includeOptional: false },
      );

      const visibleItems = c.items.filter((ci) => ci.product.active && !ci.product.deletedAt);
      const visibleOptionalProductIds = new Set(visibleItems.filter((ci) => ci.optional).map((ci) => ci.productId));
      const requiredAvailable = c.items
        .filter((ci) => !ci.optional)
        .every((ci) => this.isProductOrderable(ci.product, settings.allowNegativeStock));

      return {
        id: c.id,
        name: c.name,
        anchorProductId: c.anchorProductId,
        choiceGroups: (Array.isArray(c.choiceGroupsJson) ? c.choiceGroupsJson : []).map((group: any) => ({
          ...group,
          productIds: (Array.isArray(group.productIds) ? group.productIds : []).filter((id: string) => visibleOptionalProductIds.has(id)),
        })).filter((group: any) => group.productIds.length > 0),
        description: c.description,
        imageUrl: c.imageUrl,
        comboPrice: calc.comboPrice.toFixed(2),
        individualTotal: calc.individualSaleTotal.toFixed(2),
        discount: calc.discount.toFixed(2),
        available: requiredAvailable && c.items.length > 0,
        items: visibleItems.map((ci) => ({
          id: ci.id,
          productId: ci.productId,
          quantity: Number(ci.quantity),
          optional: ci.optional,
          priceDelta: money(ci.priceDelta).toFixed(2),
          product: {
            id: ci.product.id,
            name: ci.product.name,
            salePrice: money(ci.product.salePrice).toFixed(2),
            imageUrl: ci.product.imageUrl,
            available: this.isProductOrderable(ci.product, settings.allowNegativeStock),
            variations: ci.product.variations.map((v) => ({
              id: v.id,
              name: v.name,
              value: v.value,
              priceDelta: money(v.priceDelta).toFixed(2),
            })),
            options: ci.product.allowsAddons
              ? ci.product.options.map((o) => this.serializePublicOption(o))
              : ci.product.options.filter((o) => o.type !== 'ADDON').map((o) => this.serializePublicOption(o)),
          },
        })),
      };
    });

    return {
      company: {
        slug: ctx.slug,
        name: settings.businessName,
        logoUrl: settings.logoUrl,
        bannerUrl: settings.bannerUrl,
        description: settings.publicDescription,
        contactPhone: settings.contactPhone,
        whatsappNumber: settings.whatsappNumber,
        address: settings.publicAddress,
        currency: settings.currency,
        timezone: settings.timezone,
        locale: settings.locale,
        deliveryEnabled: settings.deliveryEnabled,
        pickupEnabled: settings.pickupEnabled,
        minimumOrderAmount: settings.minimumOrderAmount.toFixed(2),
        deliveryFee: settings.defaultDeliveryFee.toFixed(2),
        deliveryCondominiums: parseDeliveryAreas(settings.deliveryAreasJson).map((area) => area.name),
        freeDeliveryThreshold: settings.freeDeliveryThreshold ? settings.freeDeliveryThreshold.toFixed(2) : null,
        estimatedPrepMinutes: settings.estimatedPrepMinutes,
        acceptedPaymentMethods: ctx.acceptedPaymentMethods,
      },
      operatingStatus: ctx.operatingStatus,
      categories,
      products: visibleProducts,
      combos: publicCombos,
    };
  }

  async getPublicProduct(slug: string, productId: string) {
    const ctx = await this.resolveMenuContext(slug);
    const product = await this.prisma.product.findFirst({
      where: { id: productId, companyId: ctx.companyId, active: true, deletedAt: null },
      include: {
        category: { select: { id: true, name: true, active: true, deletedAt: true } },
        variations: { where: { active: true }, orderBy: { priceDelta: 'asc' } },
        options: { where: { active: true }, orderBy: { createdAt: 'asc' } },
        inventory: { select: { currentQuantity: true } },
      },
    });
    if (!product || (product.category && (!product.category.active || product.category.deletedAt))) {
      throw new NotFoundException('Produto não encontrado');
    }

    let halfAndHalfFlavors: Array<{
      id: string;
      name: string;
      description: string | null;
      imageUrl: string | null;
      salePrice: string;
      variations: Array<{ id: string; name: string; value: string; priceDelta: string }>;
    }> = [];

    if (product.supportsHalfAndHalf) {
      const candidates = await this.prisma.product.findMany({
        where: {
          companyId: ctx.companyId,
          active: true,
          available: true,
          supportsHalfAndHalf: true,
          deletedAt: null,
        },
        orderBy: { name: 'asc' },
        include: {
          variations: { where: { active: true }, orderBy: { priceDelta: 'asc' } },
          inventory: { select: { currentQuantity: true } },
        },
      });
      halfAndHalfFlavors = candidates
        .filter((c) => this.isProductOrderable(c, ctx.settings.allowNegativeStock))
        .map((c) => ({
          id: c.id,
          name: c.name,
          description: c.description,
          imageUrl: c.imageUrl,
          salePrice: money(c.salePrice).toFixed(2),
          variations: c.variations.map((v) => ({
            id: v.id,
            name: v.name,
            value: v.value,
            priceDelta: money(v.priceDelta).toFixed(2),
          })),
        }));
    }

    return {
      ...this.serializePublicProduct(product, ctx.settings.allowNegativeStock),
      halfAndHalfFlavors,
    };
  }

  async quoteCart(slug: string, dto: PublicQuoteDto) {
    const ctx = await this.resolveMenuContext(slug);
    this.validateFulfillmentType(ctx, dto.orderType);

    const prepared = await this.orders.prepareOrderLines(
      ctx.companyId,
      this.toOrderItemDtos(dto.items),
      {
        enforceAvailability: true,
        allowManualAdditions: false,
        allowNegativeStock: ctx.settings.allowNegativeStock,
      },
    );

    const preDeliveryTotals = this.orderPricing.computeOrderTotals(prepared.pricingLines, {
      deliveryFee: 0,
      orderDiscount: 0,
    });
    const subtotalWithAdditions = money(preDeliveryTotals.subtotal.plus(preDeliveryTotals.additionsTotal));
    const deliveryFee = this.computeDeliveryFee(ctx, dto.orderType, subtotalWithAdditions, dto.neighborhood);
    const coupon = await this.orders.resolveCoupon(ctx.companyId, dto.couponCode);
    const totals = this.orderPricing.computeOrderTotals(prepared.pricingLines, {
      deliveryFee,
      orderDiscount: coupon?.value ?? 0,
      orderDiscountType: coupon?.type ?? 'VALUE',
    });

    const meetsMinimumOrder = subtotalWithAdditions.gte(ctx.settings.minimumOrderAmount);
    return {
      items: prepared.pricedSummaries,
      subtotal: totals.subtotal.toFixed(2),
      additionsTotal: totals.additionsTotal.toFixed(2),
      discountTotal: totals.discountTotal.toFixed(2),
      deliveryFee: totals.deliveryFee.toFixed(2),
      total: totals.total.toFixed(2),
      minimumOrderAmount: ctx.settings.minimumOrderAmount.toFixed(2),
      meetsMinimumOrder,
      freeDeliveryThreshold: ctx.settings.freeDeliveryThreshold
        ? ctx.settings.freeDeliveryThreshold.toFixed(2)
        : null,
    };
  }

  validateFulfillmentType(ctx: ResolvedMenuContext, orderType: 'DELIVERY' | 'PICKUP'): void {
    if (orderType === 'DELIVERY' && !ctx.settings.deliveryEnabled) {
      throw new BadRequestException('Esta loja não está realizando entregas no momento.');
    }
    if (orderType === 'PICKUP' && !ctx.settings.pickupEnabled) {
      throw new BadRequestException('Esta loja não está aceitando retiradas no momento.');
    }
  }

  computeDeliveryFee(ctx: ResolvedMenuContext, orderType: 'DELIVERY' | 'PICKUP', itemsTotal: Decimal, neighborhood?: string | null): Decimal {
    if (orderType !== 'DELIVERY') return money(0);
    const areas = parseDeliveryAreas(ctx.settings.deliveryAreasJson);
    let areaMatch: { name: string; fee: number } | null = null;
    if (areas.length > 0) {
      const wanted = (neighborhood ?? '').trim().toLowerCase(); if (!wanted) throw new BadRequestException('Informe o bairro para calcular a entrega.');
      areaMatch = areas.find((a) => a.name.trim().toLowerCase() === wanted) ?? null;
      if (!areaMatch) throw new BadRequestException('Bairro não atendido para entrega.');
    }
    if (ctx.settings.freeDeliveryThreshold && itemsTotal.gte(ctx.settings.freeDeliveryThreshold)) return money(0);
    if (areaMatch) return money(areaMatch.fee);
    return money(ctx.settings.defaultDeliveryFee);
  }

  toOrderItemDtos(items: PublicOrderItemDto[]) {
    return items.map((it) => ({
      productId: it.productId,
      comboId: it.comboId,
      variationId: it.variationId,
      quantity: it.quantity,
      halfAndHalf: it.halfAndHalf,
      secondFlavorProductId: it.secondFlavorProductId,
      selectedOptions: it.selectedOptions,
      comboSelectedProductIds: it.comboSelectedProductIds,
      comboGroupSelections: it.comboGroupSelections,
      wantsSache: it.wantsSache,
      comboItemCustomizations: it.comboItemCustomizations,
      notes: it.notes,
    }));
  }

  private isProductOrderable(
    p: { active: boolean; available: boolean; deletedAt: Date | null; trackStock: boolean; inventory?: { currentQuantity: Decimal } | null },
    allowNegativeStock: boolean,
  ): boolean {
    if (!p.active || !p.available || p.deletedAt) return false;
    if (p.trackStock && !allowNegativeStock && p.inventory) {
      return toDecimal(p.inventory.currentQuantity).gt(0);
    }
    return true;
  }

  private serializePublicProduct(
    p: {
      id: string;
      categoryId: string | null;
      name: string;
      description: string | null;
      imageUrl: string | null;
      salePrice: Decimal;
      active: boolean;
      available: boolean;
      deletedAt: Date | null;
      trackStock: boolean;
      supportsHalfAndHalf: boolean;
      allowsAddons: boolean;
      category: { id: string; name: string } | null;
      variations: Array<{ id: string; name: string; value: string; priceDelta: Decimal }>;
      options: Array<{
        id: string;
        name: string;
        type: string;
        valuesJson: unknown;
        priceDelta: Decimal;
        required: boolean;
        minSelect: number;
        maxSelect: number;
      }>;
      inventory?: { currentQuantity: Decimal } | null;
    },
    allowNegativeStock: boolean,
  ) {
    const orderable = this.isProductOrderable(p, allowNegativeStock);
    return {
      id: p.id,
      categoryId: p.categoryId,
      categoryName: p.category?.name ?? null,
      name: p.name,
      description: p.description,
      imageUrl: p.imageUrl,
      salePrice: money(p.salePrice).toFixed(2),
      available: orderable,
      supportsHalfAndHalf: p.supportsHalfAndHalf,
      allowsAddons: p.allowsAddons,
      variations: p.variations.map((v) => ({
        id: v.id,
        name: v.name,
        value: v.value,
        priceDelta: money(v.priceDelta).toFixed(2),
      })),
      options: (p.allowsAddons ? p.options : p.options.filter((o) => o.type !== 'ADDON')).map((o) =>
        this.serializePublicOption(o),
      ),
    };
  }

  private serializePublicOption(o: {
    id: string;
    name: string;
    type: string;
    valuesJson: unknown;
    priceDelta: Decimal;
    required: boolean;
    minSelect: number;
    maxSelect: number;
  }) {
    const values = Array.isArray(o.valuesJson)
      ? (o.valuesJson as Array<{ value: string; priceDelta?: number | string }>).map((v) => ({
          value: v.value,
          priceDelta: money(v.priceDelta ?? o.priceDelta).toFixed(2),
        }))
      : [];
    return {
      id: o.id,
      name: o.name,
      type: o.type,
      priceDelta: money(o.priceDelta).toFixed(2),
      required: o.required,
      minSelect: o.minSelect,
      maxSelect: o.maxSelect,
      values,
    };
  }

  private extractPaymentMethods(raw: unknown): PaymentMethod[] {
    if (Array.isArray(raw) && raw.length > 0) {
      const filtered = raw.filter((m): m is PaymentMethod => VALID_METHODS.has(m as PaymentMethod));
      if (filtered.length > 0) return [...new Set(filtered)];
    }
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      const obj = raw as Record<string, unknown>;
      const enabled = DEFAULT_PUBLIC_PAYMENT_METHODS.filter((m) => obj[m] === true);
      if (enabled.length > 0) return enabled;
    }
    return DEFAULT_PUBLIC_PAYMENT_METHODS;
  }
}
