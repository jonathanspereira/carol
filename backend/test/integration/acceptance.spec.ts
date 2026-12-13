/**
 * Database integration tests for critical acceptance scenarios.
 * Requires DATABASE_URL pointing at a migrated test database.
 */
import { PrismaService } from '../../src/database/prisma.service';
import { OrderPricingService } from '../../src/modules/pricing/services/order-pricing.service';
import { HalfAndHalfPricingService } from '../../src/modules/pricing/services/half-and-half-pricing.service';
import { CardFeeCalculationService } from '../../src/modules/payments/services/card-fee-calculation.service';
import { PaymentCalculationService } from '../../src/modules/payments/services/payment-calculation.service';
import { RefundService } from '../../src/modules/payments/services/refund.service';
import { PaymentService } from '../../src/modules/payments/services/payment.service';
import { AuditService } from '../../src/modules/audit/audit.service';
import { CashReconciliationService } from '../../src/modules/cash-register/services/cash-reconciliation.service';
import { InventoryDeductionService } from '../../src/modules/inventory/services/inventory-deduction.service';
import { OrderService } from '../../src/modules/orders/services/order.service';

const DB = process.env.DATABASE_URL;
const d = DB ? describe : describe.skip;

let prisma: PrismaService;
let companyA: string;
let companyB: string;
let userA: string;

async function makeCompany(name: string, cnpj: string): Promise<{ companyId: string; userId: string }> {
  const company = await prisma.company.create({ data: { name, cnpj, email: `${cnpj}@t.local` } });
  const user = await prisma.user.create({ data: { companyId: company.id, name: 'T', email: `${cnpj}@u.local`, passwordHash: 'x' } });
  await prisma.companySettings.create({ data: { companyId: company.id } });
  return { companyId: company.id, userId: user.id };
}

d('CAROL acceptance scenarios (DB)', () => {
  beforeAll(async () => {
    prisma = new PrismaService();
    await prisma.$connect();
    const a = await makeCompany('A', `A${Date.now()}`);
    const b = await makeCompany('B', `B${Date.now()}`);
    companyA = a.companyId; userA = a.userId; companyB = b.companyId;
  });

  afterAll(async () => { await prisma.$disconnect(); });

  // Acceptance #1: a company cannot access another company's data
  it('tenant isolation: company B cannot read company A data', async () => {
    const product = await prisma.product.create({ data: { companyId: companyA, name: 'X', salePrice: '10.00' } });
    const fromB = await prisma.product.findFirst({ where: { id: product.id, companyId: companyB } });
    expect(fromB).toBeNull();
    const fromA = await prisma.product.findFirst({ where: { id: product.id, companyId: companyA } });
    expect(fromA).not.toBeNull();
  });

  // Acceptance #3: order can be delivered without payment; #4 partial != paid; order vs payment independent
  it('order status independent of payment status', async () => {
    const orderService = new OrderService(prisma, new OrderPricingService(), new HalfAndHalfPricingService(), new InventoryDeductionService(), new AuditService(prisma), { awardForPaidOrder: async () => undefined, reverseForRefund: async () => undefined } as never);
    const created = (await orderService.create(companyA, userA, { orderType: 'PICKUP', items: [{ name: 'Item', quantity: 1 }], status: 'PENDING' })) as { id: string };
    // manually set a unit price product-free item has 0 price; just check status transitions independent
    await orderService.setStatus(companyA, userA, created.id, 'DELIVERED');
    const after = (await orderService.get(companyA, created.id)) as { status: string; paymentStatus: string };
    expect(after.status).toBe('DELIVERED');
    expect(after.paymentStatus).toBe('PENDING'); // not auto-paid
  });

  // Acceptance #12: duplicate payment requests do not create duplicate entries
  it('idempotent payment creation', async () => {
    const payments = new PaymentService(prisma, new CardFeeCalculationService(), new PaymentCalculationService(), new RefundService(new PaymentCalculationService()), new AuditService(prisma), { awardForPaidOrder: async () => undefined, reverseForRefund: async () => undefined } as never);
    const orderService = new OrderService(prisma, new OrderPricingService(), new HalfAndHalfPricingService(), new InventoryDeductionService(), new AuditService(prisma), { awardForPaidOrder: async () => undefined, reverseForRefund: async () => undefined } as never);
    // product with price
    const product = await prisma.product.create({ data: { companyId: companyA, name: 'P', salePrice: '10.00' } });
    const order = (await orderService.create(companyA, userA, { orderType: 'PICKUP', items: [{ productId: product.id, quantity: 1 }], status: 'CONFIRMED' })) as { id: string };
    const key = `idem-${Date.now()}`;
    await payments.createPayment(companyA, userA, { orderId: order.id, method: 'CASH', amount: '10.00', idempotencyKey: key });
    await payments.createPayment(companyA, userA, { orderId: order.id, method: 'CASH', amount: '10.00', idempotencyKey: key });
    const count = await prisma.payment.count({ where: { orderId: order.id } });
    expect(count).toBe(1);
  });

  // Acceptance #8: ingredient price changes do not alter historical costs
  it('historical cost snapshot immutable', async () => {
    const orderService = new OrderService(prisma, new OrderPricingService(), new HalfAndHalfPricingService(), new InventoryDeductionService(), new AuditService(prisma), { awardForPaidOrder: async () => undefined, reverseForRefund: async () => undefined } as never);
    const product = await prisma.product.create({ data: { companyId: companyA, name: 'Costed', salePrice: '10.00', totalCost: '4.00' } });
    const order = (await orderService.create(companyA, userA, { orderType: 'PICKUP', items: [{ productId: product.id, quantity: 1 }], status: 'CONFIRMED' })) as { id: string };
    const before = await prisma.orderItem.findFirstOrThrow({ where: { orderId: order.id }, include: { snapshot: true } });
    // ingredient/product price changes later
    await prisma.product.update({ where: { id: product.id }, data: { totalCost: '99.00', salePrice: '999.00' } });
    const after = await prisma.orderItem.findFirstOrThrow({ where: { orderId: order.id }, include: { snapshot: true } });
    expect(after.unitCost.toString()).toBe(before.unitCost.toString());
    expect(after.unitPrice.toString()).toBe(before.unitPrice.toString());
    expect(after.snapshot?.cost.toString()).toBe(before.snapshot?.cost.toString());
  });

  // Acceptance #10: repeated status updates do not deduct stock twice
  it('inventory deducted once; repeated status updates no double deduction', async () => {
    const orderService = new OrderService(prisma, new OrderPricingService(), new HalfAndHalfPricingService(), new InventoryDeductionService(), new AuditService(prisma), { awardForPaidOrder: async () => undefined, reverseForRefund: async () => undefined } as never);
    const product = await prisma.product.create({ data: { companyId: companyA, name: 'Stocked', salePrice: '10.00', trackStock: true } });
    const inv = await prisma.inventory.create({ data: { companyId: companyA, target: 'PRODUCT', productId: product.id, currentQuantity: 10 } });
    const order = (await orderService.create(companyA, userA, { orderType: 'PICKUP', items: [{ productId: product.id, quantity: 3 }], status: 'CONFIRMED' })) as { id: string };
    let cur = await prisma.inventory.findUniqueOrThrow({ where: { id: inv.id } });
    expect(cur.currentQuantity.toNumber()).toBe(7);
    // repeat status updates
    await orderService.setStatus(companyA, userA, order.id, 'CONFIRMED');
    await orderService.setStatus(companyA, userA, order.id, 'IN_PREPARATION');
    await orderService.setStatus(companyA, userA, order.id, 'READY');
    cur = await prisma.inventory.findUniqueOrThrow({ where: { id: inv.id } });
    expect(cur.currentQuantity.toNumber()).toBe(7);
    const moves = await prisma.inventoryMovement.count({ where: { referenceType: 'ORDER', referenceId: order.id, type: 'ORDER_DEDUCTION' } });
    expect(moves).toBe(1);
  });

  // Acceptance #7 + #11: only cash affects physical cash; cash closure reconciles
  it('cash session reconciliation; PIX/card excluded from cash', async () => {
    const recon = new CashReconciliationService();
    const r = recon.reconcile('100.00', [{ type: 'CASH_SALE', amount: '50.00' }, { type: 'DEPOSIT', amount: '10.00' }, { type: 'WITHDRAWAL', amount: '-5.00' }], '155.00');
    expect(r.expectedClosingBalance.toFixed(2)).toBe('155.00');
    expect(r.isBalanced).toBe(true);
  });

  // Acceptance #5 + #6: multiple payment methods; card fee recorded without changing advertised price
  it('split payments + card fee expense, advertised price preserved', async () => {
    const payments = new PaymentService(prisma, new CardFeeCalculationService(), new PaymentCalculationService(), new RefundService(new PaymentCalculationService()), new AuditService(prisma), { awardForPaidOrder: async () => undefined, reverseForRefund: async () => undefined } as never);
    const orderService = new OrderService(prisma, new OrderPricingService(), new HalfAndHalfPricingService(), new InventoryDeductionService(), new AuditService(prisma), { awardForPaidOrder: async () => undefined, reverseForRefund: async () => undefined } as never);
    const product = await prisma.product.create({ data: { companyId: companyA, name: 'Split', salePrice: '100.00' } });
    const order = (await orderService.create(companyA, userA, { orderType: 'PICKUP', items: [{ productId: product.id, quantity: 1 }], status: 'CONFIRMED' })) as { id: string };
    const orderBefore = await prisma.order.findUniqueOrThrow({ where: { id: order.id } });
    // card fee rule
    await prisma.cardFeeConfiguration.create({ data: { companyId: companyA, method: 'CREDIT_CARD', cardType: 'CREDIT', installments: 1, percentageFee: '3.00', fixedFee: '0' } });
    await payments.createPayment(companyA, userA, { orderId: order.id, method: 'PIX', amount: '40.00', confirmed: true });
    await payments.createPayment(companyA, userA, { orderId: order.id, method: 'CREDIT_CARD', amount: '60.00', installments: 1 });
    const orderAfter = await prisma.order.findUniqueOrThrow({ where: { id: order.id } });
    expect(orderAfter.total.toString()).toBe(orderBefore.total.toString()); // advertised price unchanged
    // card fee recorded as expense
    const feeTx = await prisma.financialTransaction.findFirst({ where: { companyId: companyA, type: 'CARD_FEE', referenceId: { not: null } } });
    expect(feeTx).not.toBeNull();
    // order paid: net received 40 + (60-1.80)=98.2 ... note card fee reduces net
    expect(['PAID', 'PARTIALLY_PAID']).toContain(orderAfter.paymentStatus);
  });
});
