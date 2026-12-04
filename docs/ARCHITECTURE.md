# CAROL — Architecture

CAROL is a multi-tenant SaaS for small businesses, restaurants, bakeries and delivery. Monorepo: independently deployable `frontend/` (Next.js → Vercel) + `backend/` (NestJS + Prisma → Render Docker) + PostgreSQL (Supabase).

## Layers
- **Frontend**: App Router, feature-based modules, reusable UI kit (`components/ui`), TanStack Query server state, React Hook Form + Zod, typed `api` client. Frontend is presentation only; never a security boundary.
- **Backend**: modular NestJS domains (`src/modules/*`), thin controllers, services with business rules, Prisma repositories, global guards (JWT + Permissions + Roles + Throttler), global `ValidationPipe`, centralized exception filter, Swagger. Controllers never contain complex calculations.
- **Persistence**: Prisma + PostgreSQL, `NUMERIC/DECIMAL`, FKs, unique constraints, indexes, transactions. `companyId` on every business entity.

## Dedicated domain services (section 4.9)
OrderPricingService · ProductCostService · ComboPricingService · HalfAndHalfPricingService · PaymentCalculationService · CardFeeCalculationService · CashReconciliationService · InventoryDeductionService · FinancialSummaryService · InvestmentBalanceService · RefundService. Each has independent unit tests. Money uses `decimal.js` + PostgreSQL NUMERIC; never JS floats.

## Multi-tenancy & security
Tenant id derived from verified JWT (`CurrentTenant`), never from request body. Every query scoped by `companyId`. Backend enforces permissions (`@RequirePermissions`) and roles (`@RequireRoles`). Argon2id passwords, JWT access + refresh rotation (hashed refresh tokens, reuse detection), strict CORS, Helmet, rate limiting, audit logs. See `docs/SECURITY.md`.

## Request flow
Route → ThrottlerGuard → JwtAuthGuard → RolesGuard → PermissionsGuard → ValidationPipe → Controller → Service (transactions) → Prisma → TransformInterceptor / HttpExceptionFilter.

## Order & payment independence
Order `status` (operational) and `paymentStatus` are independent. Completing/delivering an order never marks it paid. Backend computes all totals + cost snapshots. Inventory deduction is idempotent (`inventoryDeducted`). Payments idempotent (`idempotencyKey`). Only physical cash affects cash drawer.

## Frontend structure
`app/(auth)` · `app/(dashboard)` route groups · `components/ui` · `components/layout` (global header incl. +NOVO PEDIDO + cash status) · `features/*` · `hooks` · `services` · `lib` · `config`. Files target 100–200 lines. pt-BR, BRL, `America/Recife` (configurable), Intl formatting.
