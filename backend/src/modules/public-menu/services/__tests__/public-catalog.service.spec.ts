import { NotFoundException } from '@nestjs/common';
import { Decimal } from '../../../../common/utils/money';
import { ComboPricingService } from '../../../combos/services/combo-pricing.service';
import { OrderPricingService } from '../../../pricing/services/order-pricing.service';
import { OrderService } from '../../../orders/services/order.service';
import { HalfAndHalfPricingService } from '../../../pricing/services/half-and-half-pricing.service';
import { InventoryDeductionService } from '../../../inventory/services/inventory-deduction.service';
import { AuditService } from '../../../audit/audit.service';
import { PublicCatalogService } from '../public-catalog.service';
import { StoreHoursService } from '../store-hours.service';

function makeSettingsRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'set-1',
    companyId: 'comp-a',
    businessName: 'Loja A',
    logoUrl: null,
    bannerUrl: null,
    publicDescription: 'Doces e salgados',
    contactPhone: '81999990000',
    whatsappNumber: '5581999990000',
    publicAddress: 'Rua A, 10',
    address: 'Rua A, 10',
    currency: 'BRL',
    timezone: 'America/Recife',
    locale: 'pt-BR',
    publicMenuEnabled: true,
    publicMenuSlug: 'loja-a',
    deliveryEnabled: true,
    pickupEnabled: true,
    minimumOrderAmount: new Decimal('20.00'),
    defaultDeliveryFee: new Decimal('6.00'),
    freeDeliveryThreshold: new Decimal('80.00'),
    estimatedPrepMinutes: 30,
    acceptingPublicOrders: true,
    allowNegativeStock: false,
    deductInventoryOnStatus: 'CONFIRMED',
    businessHoursJson: null,
    paymentMethodsJson: ['PIX', 'CASH'],
    company: { id: 'comp-a', name: 'Loja A', active: true, deletedAt: null, timezone: 'America/Recife', currency: 'BRL' },
    ...overrides,
  };
}

describe('PublicCatalogService', () => {
  const storeHours = new StoreHoursService();
  const comboPricing = new ComboPricingService();
  const orderPricing = new OrderPricingService();

  function createService(prismaMock: Record<string, unknown>) {
    const orderSvc = new OrderService(
      prismaMock as never,
      orderPricing,
      new HalfAndHalfPricingService(),
      new InventoryDeductionService(),
      new AuditService(prismaMock as never),
      comboPricing,
    );
    return new PublicCatalogService(prismaMock as never, storeHours, comboPricing, orderPricing, orderSvc);
  }

  it('throws NotFoundException when menu is disabled or unknown', async () => {
    const prisma = {
      companySettings: {
        findFirst: jest.fn().mockResolvedValue(makeSettingsRow({ publicMenuEnabled: false })),
      },
    };
    const svc = createService(prisma);
    await expect(svc.getPublicMenu('loja-a')).rejects.toThrow(NotFoundException);
  });

  it('returns tenant-isolated menu with combo pricing and stock availability', async () => {
    const prod1 = {
      id: 'p1',
      companyId: 'comp-a',
      categoryId: 'cat-1',
      name: 'Pizza Margherita',
      description: 'Clássica',
      imageUrl: null,
      salePrice: new Decimal('35.00'),
      totalCost: new Decimal('12.00'),
      ingredientCost: new Decimal('10.00'),
      packagingCost: new Decimal('1.00'),
      laborCost: new Decimal('1.00'),
      indirectCost: new Decimal('0'),
      active: true,
      available: true,
      deletedAt: null,
      trackStock: false,
      supportsHalfAndHalf: true,
      allowsAddons: true,
      category: { id: 'cat-1', name: 'Pizzas', active: true, deletedAt: null },
      variations: [{ id: 'v1', name: 'Tamanho', value: 'Grande', priceDelta: new Decimal('10.00'), costDelta: new Decimal('3.00'), active: true }],
      options: [],
      inventory: null,
    };
    const prod2 = {
      ...prod1,
      id: 'p2',
      name: 'Refrigerante',
      salePrice: new Decimal('7.00'),
      trackStock: true,
      supportsHalfAndHalf: false,
      variations: [],
      inventory: { currentQuantity: new Decimal('0') }, // out of stock
    };

    const prisma = {
      companySettings: { findFirst: jest.fn().mockResolvedValue(makeSettingsRow()) },
      category: { findMany: jest.fn().mockResolvedValue([{ id: 'cat-1', name: 'Pizzas', slug: null, color: null, sortOrder: 0 }]) },
      product: { findMany: jest.fn().mockResolvedValue([prod1, prod2]) },
      combo: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'c1',
            name: 'Combo Pizza',
            description: null,
            imageUrl: null,
            comboPrice: new Decimal('38.00'),
            discountPercent: new Decimal('0'),
            items: [{ id: 'ci1', productId: 'p1', quantity: new Decimal('1'), optional: false, product: prod1 }],
          },
        ]),
      },
    };

    const svc = createService(prisma);
    const menu = await svc.getPublicMenu('loja-a');

    expect(menu.company.slug).toBe('loja-a');
    expect(menu.company.acceptedPaymentMethods).toEqual(['PIX', 'CASH']);
    expect(menu.products).toHaveLength(2);
    expect(menu.products[0].available).toBe(true);
    expect(menu.products[1].available).toBe(false); // out of stock when allowNegativeStock=false
    expect(menu.combos[0].comboPrice).toBe('38.00');
    expect(prisma.product.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ companyId: 'comp-a' }) }));
  });

  it('calculates free delivery threshold and minimum order in quoteCart', async () => {
    const prod = {
      id: 'p1',
      companyId: 'comp-a',
      name: 'Pizza',
      salePrice: new Decimal('50.00'),
      totalCost: new Decimal('15.00'),
      ingredientCost: new Decimal('15.00'),
      packagingCost: new Decimal('0'),
      laborCost: new Decimal('0'),
      indirectCost: new Decimal('0'),
      active: true,
      available: true,
      deletedAt: null,
      trackStock: false,
      supportsHalfAndHalf: true,
      allowsAddons: true,
      variations: [],
      options: [],
    };
    const prisma = {
      companySettings: { findFirst: jest.fn().mockResolvedValue(makeSettingsRow()) },
      product: { findFirst: jest.fn().mockResolvedValue(prod) },
    };
    const svc = createService(prisma);

    const quoteUnderThreshold = await svc.quoteCart('loja-a', {
      orderType: 'DELIVERY',
      items: [{ productId: 'p1', quantity: 1 }],
    });
    expect(quoteUnderThreshold.deliveryFee).toBe('6.00');
    expect(quoteUnderThreshold.total).toBe('56.00');
    expect(quoteUnderThreshold.meetsMinimumOrder).toBe(true);

    const quoteFreeDelivery = await svc.quoteCart('loja-a', {
      orderType: 'DELIVERY',
      items: [{ productId: 'p1', quantity: 2 }],
    });
    expect(quoteFreeDelivery.deliveryFee).toBe('0.00');
    expect(quoteFreeDelivery.total).toBe('100.00');
  });
});
