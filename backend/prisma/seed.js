"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const argon2 = __importStar(require("argon2"));
const permissions_1 = require("../src/common/constants/permissions");
const prisma = new client_1.PrismaClient();
async function main() {
    const passwordHash = await argon2.hash('Admin@123456', { type: argon2.argon2id });
    for (const key of permissions_1.PERMISSIONS)
        await prisma.permission.upsert({ where: { key }, update: {}, create: { key } });
    const company = await prisma.company.upsert({
        where: { cnpj: '00.000.000/0001-00'.replace(/\D/g, '') || '00000000000100' },
        update: {},
        create: { name: 'Padaria Aurora (Demo)', cnpj: '00000000000100', email: 'demo@carol.local', active: true }
    });
    async function seedRoles(companyId) {
        for (const slug of permissions_1.ROLES) {
            const role = await prisma.role.upsert({ where: { companyId_slug: { companyId, slug } }, update: {}, create: { companyId, name: slug, slug, isSystem: true } });
            await prisma.rolePermission.deleteMany({ where: { roleId: role.id } });
            const perms = permissions_1.ROLE_PERMISSIONS[slug] ?? [];
            const rows = await prisma.permission.findMany({ where: { key: { in: perms } } });
            await prisma.rolePermission.createMany({ data: rows.map((p) => ({ roleId: role.id, permissionId: p.id })) });
        }
    }
    await seedRoles(company.id);
    const owner = await prisma.user.upsert({
        where: { companyId_email: { companyId: company.id, email: 'admin@carol.local' } },
        update: {},
        create: { companyId: company.id, name: 'Admin Demo', email: 'admin@carol.local', passwordHash }
    });
    const ownerRole = await prisma.role.findFirst({ where: { companyId: company.id, slug: 'OWNER' } });
    if (ownerRole)
        await prisma.userRole.upsert({ where: { userId_roleId: { userId: owner.id, roleId: ownerRole.id } }, update: {}, create: { userId: owner.id, roleId: ownerRole.id } });
    await prisma.companySettings.upsert({ where: { companyId: company.id }, update: {}, create: { companyId: company.id, businessName: company.name, orderNumberPrefix: 'PED' } });
    await prisma.cashRegister.upsert({ where: { id: `${company.id}-main` }, update: {}, create: { id: `${company.id}-main`, companyId: company.id, name: 'Caixa Principal' } }).catch(async () => {
        const existing = await prisma.cashRegister.findFirst({ where: { companyId: company.id, name: 'Caixa Principal' } });
        if (!existing)
            await prisma.cashRegister.create({ data: { companyId: company.id, name: 'Caixa Principal' } });
    });
    const cats = ['Pizzas', 'Sanduíches', 'Doces', 'Bebidas', 'Salgados', 'Combos'];
    for (const name of cats)
        await prisma.category.upsert({ where: { companyId_name: { companyId: company.id, name } }, update: {}, create: { companyId: company.id, name } });
    const ingredients = [
        { name: 'Farinha de trigo', baseUnit: 'g', averageCost: '0.005' },
        { name: 'Queijo mussarela', baseUnit: 'g', averageCost: '0.035' },
        { name: 'Molho de tomate', baseUnit: 'ml', averageCost: '0.008' },
        { name: 'Presunto', baseUnit: 'g', averageCost: '0.04' }
    ];
    for (const i of ingredients) {
        const ing = await prisma.ingredient.create({ data: { companyId: company.id, name: i.name, baseUnit: i.baseUnit, averageCost: i.averageCost } }).catch(() => null);
        if (ing)
            await prisma.inventory.create({ data: { companyId: company.id, target: 'INGREDIENT', ingredientId: ing.id, unit: i.baseUnit, currentQuantity: 5000, minQuantity: 500, unitCost: i.averageCost } }).catch(() => undefined);
    }
    const pizzaCat = await prisma.category.findFirst({ where: { companyId: company.id, name: 'Pizzas' } });
    const pizza = await prisma.product.create({ data: { companyId: company.id, categoryId: pizzaCat?.id, name: 'Pizza Margherita', salePrice: '35.00', costPrice: '12.00', supportsHalfAndHalf: true, active: true, available: true } }).catch(() => null);
    if (pizza)
        await prisma.productVariation.createMany({ data: [
                { companyId: company.id, productId: pizza.id, name: 'Tamanho', value: 'Pequena', priceDelta: '-5.00' },
                { companyId: company.id, productId: pizza.id, name: 'Tamanho', value: 'Grande', priceDelta: '10.00' }
            ] }).catch(() => undefined);
    const feeRules = [
        { method: 'DEBIT_CARD', cardType: 'DEBIT', installments: 1, percentageFee: '1.49', fixedFee: '0.00' },
        { method: 'CREDIT_CARD', cardType: 'CREDIT', installments: 1, percentageFee: '2.99', fixedFee: '0.00' },
        { method: 'CREDIT_CARD', cardType: 'CREDIT', installments: 3, percentageFee: '4.98', fixedFee: '0.00' }
    ];
    for (const f of feeRules)
        await prisma.cardFeeConfiguration.create({ data: { companyId: company.id, method: f.method, cardType: f.cardType, installments: f.installments, percentageFee: f.percentageFee, fixedFee: f.fixedFee } }).catch(() => undefined);
    console.log('Seed complete. Company:', company.id, 'Login: admin@carol.local / Admin@123456');
}
main().then(async () => { await prisma.$disconnect(); }).catch(async (e) => { console.error(e); await prisma.$disconnect(); process.exit(1); });
//# sourceMappingURL=seed.js.map