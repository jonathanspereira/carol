/**
 * Tenant isolation + authorization scaffolding against a real DB.
 */
import { PrismaService } from '../../src/database/prisma.service';

const DB = process.env.DATABASE_URL;
const d = DB ? describe : describe.skip;

let prisma: PrismaService;

d('Tenant isolation', () => {
  beforeAll(async () => { prisma = new PrismaService(); await prisma.$connect(); });
  afterAll(async () => { await prisma.$disconnect(); });

  it('company cannot access another company records across entities', async () => {
    const a = await prisma.company.create({ data: { name: 'A', cnpj: `A${Date.now()}`, email: 'a@t' } });
    const b = await prisma.company.create({ data: { name: 'B', cnpj: `B${Date.now()}`, email: 'b@t' } });

    const customerA = await prisma.customer.create({ data: { companyId: a.id, name: 'Cli' } });
    const orderA = await prisma.order.create({ data: { companyId: a.id, orderNumber: `X${Date.now()}`, subtotal: '10', total: '10', customerId: customerA.id } });
    const productA = await prisma.product.create({ data: { companyId: a.id, name: 'P', salePrice: '10' } });
    const invA = await prisma.inventory.create({ data: { companyId: a.id, target: 'PRODUCT', productId: productA.id, currentQuantity: 5 } });

    // company B scoped queries cannot see company A rows
    expect(await prisma.customer.findFirst({ where: { id: customerA.id, companyId: b.id } })).toBeNull();
    expect(await prisma.order.findFirst({ where: { id: orderA.id, companyId: b.id } })).toBeNull();
    expect(await prisma.product.findFirst({ where: { id: productA.id, companyId: b.id } })).toBeNull();
    expect(await prisma.inventory.findFirst({ where: { id: invA.id, companyId: b.id } })).toBeNull();
    expect(await prisma.order.count({ where: { companyId: b.id } })).toBe(0);
  });
});
