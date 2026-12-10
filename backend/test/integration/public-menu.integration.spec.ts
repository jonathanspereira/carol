/**
 * Database integration tests for public online menu, ordering, and multi-tenant isolation.
 * Runs when DATABASE_URL points at a migrated PostgreSQL database.
 */
import { PrismaService } from '../../src/database/prisma.service';
import { AuditService } from '../../src/modules/audit/audit.service';
import { ComboPricingService } from '../../src/modules/combos/services/combo-pricing.service';
import { InventoryDeductionService } from '../../src/modules/inventory/services/inventory-deduction.service';
import { OrderService } from '../../src/modules/orders/services/order.service';
import { OrderEventsService } from '../../src/modules/orders/services/order-events.service';
import { HalfAndHalfPricingService } from '../../src/modules/pricing/services/half-and-half-pricing.service';
import { OrderPricingService } from '../../src/modules/pricing/services/order-pricing.service';
import { PublicCatalogService } from '../../src/modules/public-menu/services/public-catalog.service';
import { PublicOrderService } from '../../src/modules/public-menu/services/public-order.service';
import { StoreHoursService } from '../../src/modules/public-menu/services/store-hours.service';

const DB = process.env.DATABASE_URL;
const d = DB ? describe : describe.skip;

d('Public Online Menu Integration (DB)', () => {
  let prisma: PrismaService;
  let orderService: OrderService;
  let catalog: PublicCatalogService;
  let publicOrders: PublicOrderService;

  let companyAId: string;
  let companyBId: string;
  let slugA: string;
  let slugB: string;
  let pizzaAId: string;
  let pizzaBId: string;
  let comboAId: string;
  let foreignProductId: string;

  beforeAll(async () => {
    prisma = new PrismaService();
    await prisma.$connect();

    const orderPricing = new OrderPricingService();
    const comboPricing = new ComboPricingService();
    const audit = new AuditService(prisma);
    orderService = new OrderService(
      prisma,
      orderPricing,
      new HalfAndHalfPricingService(),
      new InventoryDeductionService(),
      audit,
      comboPricing,
    );
    catalog = new PublicCatalogService(prisma, new StoreHoursService(), comboPricing, orderPricing, orderService);
    publicOrders = new PublicOrderService(prisma, catalog, orderPricing, orderService, audit, new OrderEventsService());

    const ts = Date.now();
    slugA = `loja-a-${ts}`;
    slugB = `loja-b-${ts}`;

    const cA = await prisma.company.create({ data: { name: 'Loja A', cnpj: `10${ts}`, email: `a${ts}@t.local` } });
    const cB = await prisma.company.create({ data: { name: 'Loja B', cnpj: `20${ts}`, email: `b${ts}@t.local` } });
    companyAId = cA.id;
    companyBId = cB.id;

    await prisma.companySettings.create({
      data: {
        companyId: companyAId,
        businessName: 'Loja A',
        publicMenuEnabled: true,
        publicMenuSlug: slugA,
        deliveryEnabled: true,
        pickupEnabled: true,
        defaultDeliveryFee: '7.00',
        minimumOrderAmount: '20.00',
        acceptingPublicOrders: true,
        paymentMethodsJson: ['PIX', 'CASH'],
      },
    });
    await prisma.companySettings.create({
      data: {
        companyId: companyBId,
        businessName: 'Loja B',
        publicMenuEnabled: true,
        publicMenuSlug: slugB,
        deliveryEnabled: true,
        pickupEnabled: true,
        acceptingPublicOrders: true,
      },
    });

    const pA = await prisma.product.create({
      data: { companyId: companyAId, name: 'Pizza Mussarela', salePrice: '30.00', supportsHalfAndHalf: true, active: true, available: true },
    });
    const pB = await prisma.product.create({
      data: { companyId: companyAId, name: 'Pizza Calabresa', salePrice: '40.00', supportsHalfAndHalf: true, active: true, available: true },
    });
    const combo = await prisma.combo.create({
      data: {
        companyId: companyAId,
        name: 'Combo Duplo',
        comboPrice: '55.00',
        active: true,
        items: { create: [{ companyId: companyAId, productId: pA.id, quantity: 1 }] },
      },
    });
    const foreign = await prisma.product.create({
      data: { companyId: companyBId, name: 'Produto Secreto B', salePrice: '99.00', active: true, available: true },
    });

    pizzaAId = pA.id;
    pizzaBId = pB.id;
    comboAId = combo.id;
    foreignProductId = foreign.id;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('isolates public menus between Company A and Company B', async () => {
    const menuA = await catalog.getPublicMenu(slugA);
    const menuB = await catalog.getPublicMenu(slugB);

    expect(menuA.products.map((p) => p.id)).toContain(pizzaAId);
    expect(menuA.products.map((p) => p.id)).not.toContain(foreignProductId);
    expect(menuB.products.map((p) => p.id)).toContain(foreignProductId);
    expect(menuB.products.map((p) => p.id)).not.toContain(pizzaAId);

    await expect(
      publicOrders.createPublicOrder(slugA, {
        customerName: 'Atacante',
        customerPhone: '81999990000',
        orderType: 'PICKUP',
        paymentMethod: 'PIX',
        items: [{ productId: foreignProductId, quantity: 1 }],
      }),
    ).rejects.toThrow();
  });

  it('creates an ONLINE order visible in admin OrderService and tracks via token', async () => {
    const created = await publicOrders.createPublicOrder(slugA, {
      customerName: 'Carlos Teste',
      customerPhone: '81988887777',
      orderType: 'DELIVERY',
      deliveryAddress: { street: 'Av. Boa Viagem', number: '100', neighborhood: 'Boa Viagem' },
      paymentMethod: 'PIX',
      idempotencyKey: `int-${Date.now()}`,
      items: [
        { productId: pizzaAId, halfAndHalf: true, secondFlavorProductId: pizzaBId, quantity: 1 },
        { comboId: comboAId, quantity: 1 },
      ],
    });

    // Half-and-half (30+40)/2 = 35 + Combo 55 + Delivery 7 = 97.00
    expect(created.total).toBe('97.00');
    expect(created.paymentStatus).toBe('PENDING');

    const dbOrder = await prisma.order.findFirstOrThrow({ where: { companyId: companyAId, trackingToken: created.trackingToken! } });
    expect(dbOrder.source).toBe('ONLINE');

    // Visible in admin OrderService
    const adminOrder = (await orderService.get(companyAId, dbOrder.id)) as { source: string; orderNumber: string };
    expect(adminOrder.source).toBe('ONLINE');
    expect(adminOrder.orderNumber).toBe(created.orderNumber);

    // Company B cannot view Company A's order
    await expect(orderService.get(companyBId, dbOrder.id)).rejects.toThrow();
  });
});
