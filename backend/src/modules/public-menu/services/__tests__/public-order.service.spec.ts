import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Decimal } from '../../../../common/utils/money';
import { ComboPricingService } from '../../../combos/services/combo-pricing.service';
import { OrderPricingService } from '../../../pricing/services/order-pricing.service';
import { HalfAndHalfPricingService } from '../../../pricing/services/half-and-half-pricing.service';
import { InventoryDeductionService } from '../../../inventory/services/inventory-deduction.service';
import { AuditService } from '../../../audit/audit.service';
import { OrderService } from '../../../orders/services/order.service';
import { PublicCatalogService } from '../public-catalog.service';
import { PublicOrderService } from '../public-order.service';
import { OrderEventsService } from '../../../orders/services/order-events.service';
import { StoreHoursService } from '../store-hours.service';

describe('PublicOrderService', () => {
  function setup() {
    const pizzaA = {
      id: 'pizza-a',
      companyId: 'comp-a',
      name: 'Pizza Margherita',
      salePrice: new Decimal('30.00'),
      totalCost: new Decimal('10.00'),
      ingredientCost: new Decimal('10.00'),
      packagingCost: new Decimal('0'),
      laborCost: new Decimal('0'),
      indirectCost: new Decimal('0'),
      active: true,
      available: true,
      deletedAt: null,
      trackStock: false,
      supportsHalfAndHalf: true,
      allowsAddons: true,
      variations: [{ id: 'var-g', name: 'Tamanho', value: 'Grande', priceDelta: new Decimal('10.00'), costDelta: new Decimal('2.00'), active: true }],
      options: [
        {
          id: 'opt-borda',
          name: 'Borda',
          type: 'CUSTOMIZATION',
          valuesJson: [{ value: 'Catupiry', priceDelta: '8.00', costDelta: '2.00' }],
          priceDelta: new Decimal('0'),
          costDelta: new Decimal('0'),
          required: false,
          minSelect: 0,
          maxSelect: 1,
          active: true,
        },
      ],
    };
    const pizzaB = {
      ...pizzaA,
      id: 'pizza-b',
      name: 'Pizza Calabresa',
      salePrice: new Decimal('40.00'),
      variations: [{ id: 'var-g-b', name: 'Tamanho', value: 'Grande', priceDelta: new Decimal('10.00'), costDelta: new Decimal('2.00'), active: true }],
      options: [],
    };

    const createdOrders: Record<string, unknown>[] = [];
    const createdPayments: Record<string, unknown>[] = [];

    const tx = {
      customerAccount: { findFirst: jest.fn().mockResolvedValue(null) },
      customer: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 'cust-1', name: 'Maria', phone: '81999998888' }),
        update: jest.fn(),
      },
      customerAddress: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 'addr-1' }),
      },
      order: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockImplementation(async ({ data }) => {
          const row = { id: 'ord-1', ...data, createdAt: new Date(), updatedAt: new Date() };
          createdOrders.push(row);
          return row;
        }),
      },
      delivery: { create: jest.fn().mockResolvedValue({ id: 'del-1' }) },
      payment: {
        create: jest.fn().mockImplementation(async ({ data }) => {
          createdPayments.push(data);
          return { id: 'pay-1', ...data };
        }),
      },
    };

    const prisma = {
      companySettings: {
        findFirst: jest.fn().mockResolvedValue({
          companyId: 'comp-a',
          businessName: 'Loja A',
          publicMenuEnabled: true,
          publicMenuSlug: 'loja-a',
          deliveryEnabled: true,
          pickupEnabled: true,
          minimumOrderAmount: new Decimal('20.00'),
          defaultDeliveryFee: new Decimal('5.00'),
          freeDeliveryThreshold: null,
          estimatedPrepMinutes: 30,
          acceptingPublicOrders: true,
          allowNegativeStock: false,
          deductInventoryOnStatus: 'CONFIRMED',
          paymentMethodsJson: ['PIX', 'CASH'],
          timezone: 'America/Recife',
          locale: 'pt-BR',
          currency: 'BRL',
          company: { id: 'comp-a', name: 'Loja A', active: true, deletedAt: null, timezone: 'America/Recife', currency: 'BRL' },
        }),
        findUnique: jest.fn().mockResolvedValue({
          companyId: 'comp-a',
          businessName: 'Loja A',
          publicMenuSlug: 'loja-a',
          estimatedPrepMinutes: 30,
          whatsappNumber: '5581999990000',
          contactPhone: '81999990000',
          publicAddress: 'Rua A, 10',
          company: { name: 'Loja A' },
        }),
      },
      product: {
        findFirst: jest.fn().mockImplementation(async ({ where }: { where: { id: string } }) => {
          if (where.id === 'pizza-a') return pizzaA;
          if (where.id === 'pizza-b') return pizzaB;
          return null;
        }),
      },
      order: {
        findFirst: jest.fn().mockImplementation(async ({ where }: { where: { trackingToken?: string } }) => {
          const found = createdOrders.find((o) => o.trackingToken === where.trackingToken);
          if (!found) return null;
          return {
            ...found,
            items: [
              {
                name: 'Pizza Margherita / Pizza Calabresa (Grande)',
                quantity: new Decimal('1'),
                unitPrice: new Decimal('45.00'),
                additions: new Decimal('8.00'),
                total: new Decimal('53.00'),
                customizationJson: null,
                notes: null,
              },
            ],
            payments: createdPayments,
            delivery: { status: 'PENDING', estimatedDeliveryAt: null, deliveredAt: null },
            customer: { name: 'Maria Silva' },
          };
        }),
      },
      auditLog: { create: jest.fn() },
      $transaction: jest.fn().mockImplementation(async (cb: (t: typeof tx) => unknown) => cb(tx)),
    };

    const orderPricing = new OrderPricingService();
    const comboPricing = new ComboPricingService();
    const audit = new AuditService(prisma as never);
    const orderService = new OrderService(
      prisma as never,
      orderPricing,
      new HalfAndHalfPricingService(),
      new InventoryDeductionService(),
      audit,
      comboPricing,
    );
    const catalog = new PublicCatalogService(prisma as never, new StoreHoursService(), comboPricing, orderPricing, orderService);
    const orderEvents = new OrderEventsService();
    const publicOrders = new PublicOrderService(prisma as never, catalog, orderPricing, orderService, audit, orderEvents);

    return { prisma, tx, publicOrders, createdOrders, createdPayments, orderEvents };
  }

  it('creates an ONLINE half-and-half order with server-calculated prices and PENDING PIX payment', async () => {
    const { publicOrders, createdOrders, createdPayments } = setup();

    const res = await publicOrders.createPublicOrder('loja-a', {
      customerName: 'Maria Silva',
      customerPhone: '(81) 99999-8888',
      orderType: 'DELIVERY',
      deliveryAddress: { street: 'Rua B', number: '100', neighborhood: 'Centro' },
      paymentMethod: 'PIX',
      items: [
        {
          productId: 'pizza-a',
          variationId: 'var-g',
          halfAndHalf: true,
          secondFlavorProductId: 'pizza-b',
          selectedOptions: [{ optionId: 'opt-borda', values: ['Catupiry'] }],
          quantity: 1,
        },
      ],
    });

    // Flavor A Grande: 30+10=40, Flavor B Grande: 40+10=50 => avg 45.00 + Borda 8.00 + Delivery 5.00 = 58.00
    expect(createdOrders).toHaveLength(1);
    expect(createdOrders[0].source).toBe('ONLINE');
    expect(createdOrders[0].status).toBe('PENDING');
    expect(createdOrders[0].paymentStatus).toBe('PENDING');
    expect(createdOrders[0].cashSessionId).toBeNull();
    expect((createdOrders[0].total as Decimal).toFixed(2)).toBe('58.00');

    // Payment MUST remain PENDING (not auto-paid!)
    expect(createdPayments).toHaveLength(1);
    expect(createdPayments[0].status).toBe('PENDING');
    expect(createdPayments[0].method).toBe('PIX');

    // Tracking response hides sensitive fields and exposes only first name
    expect(res.customerFirstName).toBe('Maria');
    expect(res.total).toBe('58.00');
    expect(res.trackingToken).toHaveLength(48);
  });

  it('rejects unsupported payment method and invalid changeFor', async () => {
    const { publicOrders } = setup();
    await expect(
      publicOrders.createPublicOrder('loja-a', {
        customerName: 'João',
        customerPhone: '81999997777',
        orderType: 'PICKUP',
        paymentMethod: 'CREDIT_CARD', // not in ['PIX', 'CASH']
        items: [{ productId: 'pizza-a', quantity: 1 }],
      }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      publicOrders.createPublicOrder('loja-a', {
        customerName: 'João',
        customerPhone: '81999997777',
        orderType: 'PICKUP',
        paymentMethod: 'CASH',
        changeFor: 10, // less than 30.00
        items: [{ productId: 'pizza-a', quantity: 1 }],
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects malformed tracking token without querying DB', async () => {
    const { publicOrders, prisma } = setup();
    await expect(publicOrders.getOrderTracking('short-token')).rejects.toThrow(NotFoundException);
    expect(prisma.order.findFirst).not.toHaveBeenCalled();
  });


  it('publishes order.created with correct store + unique event id + source ONLINE; UTM persisted; no event on failed creation', async () => { const { publicOrders, createdOrders, orderEvents } = setup(); const events: import('../../../orders/services/order-events.service').OrderCreatedEvent[] = []; orderEvents.subscribe('comp-a', (e) => events.push(e)); orderEvents.subscribe('comp-b', (e) => events.push(e)); await publicOrders.createPublicOrder('loja-a', { customerName: 'Ana', customerPhone: '81999999999', orderType: 'PICKUP', paymentMethod: 'PIX', utmSource: 'instagram', utmMedium: 'social', utmCampaign: 'natal', utmContent: 'post1', utmTerm: 'pizza', items: [{ productId: 'pizza-a', quantity: 1 }] }); expect(events).toHaveLength(1); expect(events[0].event).toBe('order.created'); expect(events[0].source).toBe('ONLINE'); expect(events[0].companyId).toBe('comp-a'); expect(events[0].orderId).toBe(createdOrders[0].id); expect(events[0].eventId).toBeTruthy(); expect(createdOrders[0].utmSource).toBe('instagram'); expect(createdOrders[0].utmMedium).toBe('social'); expect(createdOrders[0].utmCampaign).toBe('natal'); expect(createdOrders[0].utmContent).toBe('post1'); expect(createdOrders[0].utmTerm).toBe('pizza'); });

  it('accepts snake_case UTM aliases', async () => { const { publicOrders, createdOrders } = setup(); await publicOrders.createPublicOrder('loja-a', { customerName: 'Ana', customerPhone: '81999999999', orderType: 'PICKUP', paymentMethod: 'PIX', utm_source: 'google', utm_medium: 'cpc', utm_campaign: 'promo', items: [{ productId: 'pizza-a', quantity: 1 }] }); expect(createdOrders[0].utmSource).toBe('google'); expect(createdOrders[0].utmMedium).toBe('cpc'); expect(createdOrders[0].utmCampaign).toBe('promo'); });


  it('no order.created event when persistence fails', async () => { const { publicOrders, orderEvents, prisma } = setup(); const events: unknown[] = []; orderEvents.subscribe('comp-a', (e) => events.push(e)); (prisma.$transaction as jest.Mock).mockRejectedValueOnce(new Error('db down')); await expect(publicOrders.createPublicOrder('loja-a', { customerName: 'Ana', customerPhone: '81999999999', orderType: 'PICKUP', paymentMethod: 'PIX', items: [{ productId: 'pizza-a', quantity: 1 }] })).rejects.toThrow('db down'); expect(events).toHaveLength(0); });
});
