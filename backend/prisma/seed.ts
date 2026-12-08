/* eslint-disable no-console */
import { PrismaClient } from '@prisma/client';
import * as argon2 from 'argon2';
import { PERMISSIONS, ROLES, ROLE_PERMISSIONS, RoleSlug } from '../src/common/constants/permissions';

const prisma = new PrismaClient();

async function main(): Promise<void> {
  // ---- PHASE 7 production safety --------------------------------------------
  // No demo users in production. No hardcoded administrator credentials.
  if ((process.env.NODE_ENV ?? 'development') === 'production') {
    console.log('Seed skipped in production. Secure administrator onboarding required (POST /auth/register-company).');
    return;
  }
  const adminEmail = process.env.SEED_ADMIN_EMAIL;
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;
  if (!adminEmail || !adminPassword) throw new Error('Set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD for non-production seeding. No hardcoded credentials.');
  const passwordHash = await argon2.hash(adminPassword + (process.env.PASSWORD_PEPPER ?? ''), { type: argon2.argon2id });

  // permissions
  for (const key of PERMISSIONS) await prisma.permission.upsert({ where: { key }, update: {}, create: { key } });

  const company = await prisma.company.upsert({
    where: { cnpj: '00.000.000/0001-00'.replace(/\D/g, '') || '00000000000100' },
    update: {},
    create: { name: 'Padaria Aurora (Demo)', cnpj: '00000000000100', email: 'demo@carol.local', active: true }
  });

  async function seedRoles(companyId: string): Promise<void> {
    for (const slug of ROLES) {
      const role = await prisma.role.upsert({ where: { companyId_slug: { companyId, slug } }, update: {}, create: { companyId, name: slug, slug, isSystem: true } });
      await prisma.rolePermission.deleteMany({ where: { roleId: role.id } });
      const perms = ROLE_PERMISSIONS[slug as RoleSlug] ?? [];
      const rows = await prisma.permission.findMany({ where: { key: { in: perms as string[] } } });
      await prisma.rolePermission.createMany({ data: rows.map((p) => ({ roleId: role.id, permissionId: p.id })) });
    }
  }
  await seedRoles(company.id);

  const owner = await prisma.user.upsert({
    where: { email: adminEmail.toLowerCase().trim() },
    update: {},
    create: { companyId: company.id, name: 'Admin Demo', email: adminEmail.toLowerCase().trim(), passwordHash }
  });
  const ownerRole = await prisma.role.findFirst({ where: { companyId: company.id, slug: 'OWNER' } });
  if (ownerRole) await prisma.userRole.upsert({ where: { userId_roleId: { userId: owner.id, roleId: ownerRole.id } }, update: {}, create: { userId: owner.id, roleId: ownerRole.id } });

  await prisma.companySettings.upsert({ where: { companyId: company.id }, update: {}, create: { companyId: company.id, businessName: company.name, orderNumberPrefix: 'PED' } });
  await prisma.cashRegister.upsert({ where: { id: `${company.id}-main` }, update: {}, create: { id: `${company.id}-main`, companyId: company.id, name: 'Caixa Principal' } }).catch(async () => {
    const existing = await prisma.cashRegister.findFirst({ where: { companyId: company.id, name: 'Caixa Principal' } });
    if (!existing) await prisma.cashRegister.create({ data: { companyId: company.id, name: 'Caixa Principal' } });
  });

  // categories
  const cats = ['Pizzas', 'Sanduíches', 'Doces', 'Bebidas', 'Salgados', 'Combos'];
  for (const name of cats) await prisma.category.upsert({ where: { companyId_name: { companyId: company.id, name } }, update: {}, create: { companyId: company.id, name } });

  // ingredients
  const ingredients = [
    { name: 'Farinha de trigo', baseUnit: 'g', averageCost: '0.005' },
    { name: 'Queijo mussarela', baseUnit: 'g', averageCost: '0.035' },
    { name: 'Molho de tomate', baseUnit: 'ml', averageCost: '0.008' },
    { name: 'Presunto', baseUnit: 'g', averageCost: '0.04' }
  ];
  for (const i of ingredients) {
    const ing = await prisma.ingredient.create({ data: { companyId: company.id, name: i.name, baseUnit: i.baseUnit, averageCost: i.averageCost } }).catch(() => null);
    if (ing) await prisma.inventory.create({ data: { companyId: company.id, target: 'INGREDIENT', ingredientId: ing.id, unit: i.baseUnit, currentQuantity: 5000, minQuantity: 500, unitCost: i.averageCost } }).catch(() => undefined);
  }

  // sample products
  const pizzaCat = await prisma.category.findFirst({ where: { companyId: company.id, name: 'Pizzas' } });
  const pizza = await prisma.product.create({ data: { companyId: company.id, categoryId: pizzaCat?.id, name: 'Pizza Margherita', salePrice: '35.00', costPrice: '12.00', supportsHalfAndHalf: true, active: true, available: true } }).catch(() => null);
  if (pizza) await prisma.productVariation.createMany({ data: [
    { companyId: company.id, productId: pizza.id, name: 'Tamanho', value: 'Pequena', priceDelta: '-5.00' },
    { companyId: company.id, productId: pizza.id, name: 'Tamanho', value: 'Grande', priceDelta: '10.00' }
  ] }).catch(() => undefined);

  // card fee configs
  const feeRules = [
    { method: 'DEBIT_CARD', cardType: 'DEBIT', installments: 1, percentageFee: '1.49', fixedFee: '0.00' },
    { method: 'CREDIT_CARD', cardType: 'CREDIT', installments: 1, percentageFee: '2.99', fixedFee: '0.00' },
    { method: 'CREDIT_CARD', cardType: 'CREDIT', installments: 3, percentageFee: '4.98', fixedFee: '0.00' }
  ];
  for (const f of feeRules) await prisma.cardFeeConfiguration.create({ data: { companyId: company.id, method: f.method as never, cardType: f.cardType as never, installments: f.installments, percentageFee: f.percentageFee, fixedFee: f.fixedFee } }).catch(() => undefined);

  console.log('Seed complete. Company:', company.id, 'Login email set via SEED_ADMIN_EMAIL.');
}

main().then(async () => { await prisma.$disconnect(); }).catch(async (e) => { console.error(e); await prisma.$disconnect(); process.exit(1); });
