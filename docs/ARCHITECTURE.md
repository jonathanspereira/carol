# CAROL — ARCHITECTURE

## CAROL architecture
Multi-tenant. `companyId` on every business entity; tenant from verified JWT only. NestJS domain modules; thin controllers; services with rules; Prisma. Global JWT+Permissions+Roles+Throttler guards; ValidationPipe; exception filter; Swagger. Dedicated services: OrderPricing, ProductCost, ComboPricing, HalfAndHalfPricing, PaymentCalculation, CardFeeCalculation, CashReconciliation, InventoryDeduction, FinancialSummary, InvestmentBalance, Refund. **Decimal-safe** (`decimal.js` + NUMERIC). **Order status ≠ payment status**; immutable snapshots; idempotent payments/orders/inventory; only physical cash in cash drawer. Frontend feature-based + reusable UI kit; pt-BR/BRL/America/Recife. Full detail in repo history.
