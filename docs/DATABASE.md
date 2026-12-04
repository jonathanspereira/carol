# CAROL — Database

PostgreSQL + Prisma. Schema: `backend/prisma/schema.prisma`. Initial migration: `prisma/migrations/20260101000000_init/migration.sql`.

## Entities
Company · User · Role · Permission · UserRole · RolePermission · RefreshToken · PasswordResetToken · CompanySettings · Customer · CustomerAddress · Category · Product · ProductVariation · ProductOption · Ingredient · IngredientPurchase · Recipe · RecipeItem · Combo · ComboItem · Order · OrderItem · OrderItemSnapshot · Payment · Refund · CardFeeConfiguration · CashRegister · CashSession · CashMovement · Inventory · InventoryMovement · FinancialTransaction · Expense · Investment · InvestmentRepayment · Delivery · AuditLog.

## Conventions
- **Tenancy**: `companyId` FK + index on every business table; queries always filter `companyId`.
- **Money**: `Decimal(14,2)` currency; `Decimal(14,4)` unit costs; `Decimal(18,6)` quantities. No floats.
- **Integrity**: FKs, `@unique` (e.g. `Order(companyId,orderNumber)`, `Payment(companyId,idempotencyKey)`, `Company.cnpj`, `User(companyId,email)`), `Cascade` where appropriate, `checkedAt`/`createdAt`/`updatedAt`, soft-delete `deletedAt`.
- **Snapshots**: `OrderItem` stores `unitPrice`+`unitCost`; `OrderItemSnapshot` immutable copy incl. cost breakdown. Historical costs never change.
- **Transactions**: orders, payments, refunds, stock, cash close use `$transaction`.
- **Idempotency**: `Order.idempotencyKey`, `Payment.idempotencyKey`, `Refund.idempotencyKey`, `FinancialTransaction.idempotencyKey`, `order.inventoryDeducted`.

## Commands
```
cd backend
npx prisma migrate dev        # create+apply migration (local)
npx prisma migrate deploy     # apply (production)
npx prisma generate
npx prisma studio
npm run prisma:seed
```
Migrations are generated SQL applied with `migrate deploy`. For Supabase use `DIRECT_URL` (5432) for migrations and pooled `DATABASE_URL` (6543, `pgbouncer=true`) for runtime.
