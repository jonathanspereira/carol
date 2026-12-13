import { INestApplication, ValidationPipe } from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import cookieParser from 'cookie-parser';
import { PrismaService } from '../src/database/prisma.service';
import { CsrfGuard } from '../src/common/guards/csrf.guard';
import { JwtAuthGuard } from '../src/common/guards/jwt-auth.guard';
import { RolesGuard } from '../src/common/guards/roles.guard';
import { PermissionsGuard } from '../src/common/guards/permissions.guard';
import { TransformInterceptor } from '../src/common/interceptors/transform.interceptor';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { PublicMenuController } from '../src/modules/public-menu/public-menu.controller';
import { PublicCatalogService } from '../src/modules/public-menu/services/public-catalog.service';
import { PublicOrderService } from '../src/modules/public-menu/services/public-order.service';
import { OrderEventsService } from '../src/modules/orders/services/order-events.service';
import { StoreHoursService } from '../src/modules/public-menu/services/store-hours.service';
import { OrderPricingService } from '../src/modules/pricing/services/order-pricing.service';
import { HalfAndHalfPricingService } from '../src/modules/pricing/services/half-and-half-pricing.service';
import { ComboPricingService } from '../src/modules/combos/services/combo-pricing.service';
import { InventoryDeductionService } from '../src/modules/inventory/services/inventory-deduction.service';
import { AuditService } from '../src/modules/audit/audit.service';
import { OrderService } from '../src/modules/orders/services/order.service';
import { Decimal } from '../src/common/utils/money';

describe('Public Menu HTTP integration (Guards + DTO ValidationPipe + Isolation)', () => {
  let app: INestApplication;

  const settingsA = {
    companyId: 'comp-a',
    businessName: 'Carolinas Doces',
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
    publicMenuSlug: 'carolinas',
    deliveryEnabled: true,
    pickupEnabled: true,
    minimumOrderAmount: new Decimal('10.00'),
    defaultDeliveryFee: new Decimal('5.00'),
    freeDeliveryThreshold: null,
    estimatedPrepMinutes: 30,
    acceptingPublicOrders: true,
    allowNegativeStock: false,
    deductInventoryOnStatus: 'CONFIRMED',
    businessHoursJson: null,
    paymentMethodsJson: ['PIX', 'CASH'],
    company: { id: 'comp-a', name: 'Carolinas Doces', active: true, deletedAt: null, timezone: 'America/Recife', currency: 'BRL' },
  };

  const productA = {
    id: 'prod-a',
    companyId: 'comp-a',
    categoryId: 'cat-a',
    name: 'Coxinha Especial',
    description: 'Frango com catupiry',
    imageUrl: null,
    salePrice: new Decimal('12.00'),
    totalCost: new Decimal('4.00'),
    ingredientCost: new Decimal('4.00'),
    packagingCost: new Decimal('0'),
    laborCost: new Decimal('0'),
    indirectCost: new Decimal('0'),
    active: true,
    available: true,
    deletedAt: null,
    trackStock: false,
    supportsHalfAndHalf: false,
    allowsAddons: true,
    category: { id: 'cat-a', name: 'Salgados', active: true, deletedAt: null },
    variations: [],
    options: [
      {
        id: 'opt-req',
        name: 'Molho',
        type: 'CUSTOMIZATION',
        valuesJson: [{ value: 'Ketchup', priceDelta: '0' }, { value: 'Barbecue', priceDelta: '2.00' }],
        priceDelta: new Decimal('0'),
        costDelta: new Decimal('0'),
        required: true,
        minSelect: 1,
        maxSelect: 1,
        active: true,
      },
    ],
    inventory: null,
  };

  const storedOrders: Record<string, unknown>[] = [];
  const storedPayments: Record<string, unknown>[] = [];

  const prismaMock = {
    companySettings: {
      findFirst: jest.fn().mockImplementation(async ({ where }: { where: { publicMenuSlug: string } }) =>
        where.publicMenuSlug === 'carolinas' ? settingsA : null,
      ),
      findUnique: jest.fn().mockResolvedValue(settingsA),
    },
    category: {
      findMany: jest.fn().mockResolvedValue([{ id: 'cat-a', name: 'Salgados', slug: null, color: null, sortOrder: 0 }]),
    },
    product: {
      findMany: jest.fn().mockResolvedValue([productA]),
      findFirst: jest.fn().mockImplementation(async ({ where }: { where: { id: string; companyId: string } }) =>
        where.id === 'prod-a' && where.companyId === 'comp-a' ? productA : null,
      ),
    },
    combo: { findMany: jest.fn().mockResolvedValue([]) },
    order: {
      findFirst: jest.fn().mockImplementation(async ({ where }: { where: { companyId?: string; idempotencyKey?: string; trackingToken?: string } }) => {
        if (where.idempotencyKey) {
          return storedOrders.find((o) => o.companyId === where.companyId && o.idempotencyKey === where.idempotencyKey) ?? null;
        }
        if (where.trackingToken) {
          const o = storedOrders.find((x) => x.trackingToken === where.trackingToken);
          if (!o) return null;
          return {
            ...o,
            items: [{ name: 'Coxinha Especial', quantity: new Decimal('2'), unitPrice: new Decimal('12.00'), additions: new Decimal('4.00'), total: new Decimal('28.00'), customizationJson: null, notes: null }],
            payments: storedPayments,
            delivery: null,
            customer: { name: 'Ana Paula' },
          };
        }
        return null;
      }),
    },
    auditLog: { create: jest.fn() },
    $transaction: jest.fn().mockImplementation(async (cb: (tx: unknown) => unknown) => {
      const tx = {
        customerAccount: {
          findFirst: jest.fn().mockResolvedValue(null),
        },
        customer: {
          findFirst: jest.fn().mockResolvedValue(null),
          create: jest.fn().mockResolvedValue({ id: 'cust-1', name: 'Ana Paula', phone: '81999990001' }),
        },
        customerAddress: { findFirst: jest.fn().mockResolvedValue(null), create: jest.fn() },
        order: {
          findFirst: jest.fn().mockResolvedValue(null),
          create: jest.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => {
            const row = { id: `ord-${storedOrders.length + 1}`, ...data, createdAt: new Date(), updatedAt: new Date() };
            storedOrders.push(row);
            return row;
          }),
        },
        delivery: { create: jest.fn() },
        payment: {
          create: jest.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => {
            storedPayments.push(data);
            return { id: 'pay-1', ...data };
          }),
        },
      };
      return cb(tx);
    }),
  };

  beforeAll(async () => {
    const mod = await Test.createTestingModule({
      controllers: [PublicMenuController],
      providers: [
        { provide: PrismaService, useValue: prismaMock },
        StoreHoursService,
        ComboPricingService,
        OrderPricingService,
        HalfAndHalfPricingService,
        InventoryDeductionService,
        AuditService,
        OrderService,
        PublicCatalogService,
        PublicOrderService,
        OrderEventsService,
        { provide: APP_GUARD, useClass: CsrfGuard },
        { provide: APP_GUARD, useClass: JwtAuthGuard },
        { provide: APP_GUARD, useClass: RolesGuard },
        { provide: APP_GUARD, useClass: PermissionsGuard },
        { provide: APP_INTERCEPTOR, useClass: TransformInterceptor },
      ],
    }).compile();

    app = mod.createNestApplication();
    app.use(cookieParser());
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true, transformOptions: { enableImplicitConversion: true } }));
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/v1/public/menus/:slug returns public catalog without auth', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/public/menus/carolinas').expect(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.company.name).toBe('Carolinas Doces');
    expect(res.body.data.products).toHaveLength(1);
    expect(res.body.data.products[0]).not.toHaveProperty('totalCost');
  });

  it('GET /api/v1/public/menus/:slug/products/:productId blocks cross-tenant product access', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/public/menus/carolinas/products/other-company-product')
      .expect(404);
  });

  it('POST /api/v1/public/menus/:slug/orders rejects price/companyId injection via ValidationPipe', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/public/menus/carolinas/orders')
      .send({
        customerName: 'Ana Paula',
        customerPhone: '81999990001',
        orderType: 'PICKUP',
        paymentMethod: 'PIX',
        companyId: 'evil-company',
        items: [{ productId: 'prod-a', quantity: 1, unitPrice: 0.01 }],
      })
      .expect(400);
  });

  it('POST /api/v1/public/menus/:slug/orders enforces required option and creates idempotent order', async () => {
    // Missing required option
    await request(app.getHttpServer())
      .post('/api/v1/public/menus/carolinas/orders')
      .send({
        customerName: 'Ana Paula',
        customerPhone: '81999990001',
        orderType: 'PICKUP',
        paymentMethod: 'PIX',
        items: [{ productId: 'prod-a', quantity: 2 }],
      })
      .expect(400);

    const payload = {
      customerName: 'Ana Paula',
      customerPhone: '81999990001',
      orderType: 'PICKUP',
      paymentMethod: 'PIX',
      idempotencyKey: 'e2e-idem-1',
      items: [{ productId: 'prod-a', quantity: 2, selectedOptions: [{ optionId: 'opt-req', values: ['Barbecue'] }] }],
    };

    const res1 = await request(app.getHttpServer()).post('/api/v1/public/menus/carolinas/orders').send(payload).expect(201);
    const token = res1.body.data.trackingToken;
    expect(token).toHaveLength(48);
    expect(res1.body.data.total).toBe('28.00'); // 2 * (12 + 2)

    // Duplicate submission with same idempotencyKey returns existing order without creating a second
    const res2 = await request(app.getHttpServer()).post('/api/v1/public/menus/carolinas/orders').send(payload).expect(201);
    expect(res2.body.data.trackingToken).toBe(token);
    expect(storedOrders).toHaveLength(1);

    // Tracking endpoint returns sanitized status
    const track = await request(app.getHttpServer()).get(`/api/v1/public/orders/${token}`).expect(200);
    expect(track.body.data.customerFirstName).toBe('Ana');
    expect(track.body.data.paymentStatus).toBe('PENDING');
    expect(track.body.data).not.toHaveProperty('companyId');
  });
});
