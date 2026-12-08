# CAROL — Security, Architecture & Production Readiness — Implementation Report

**Branch:** `fix/security-and-integrity` (not merged; no PR opened without credentials). **Basis:** existing CAROL monorepo (NestJS 10 + Prisma + PostgreSQL/Supabase; Next.js 14; Docker; Render/Vercel); **not rebuilt**. 

**Verification run (actual):** `npm run typecheck` ✅ · `npm run lint` ✅ · `npm run build` (backend+frontend) ✅ · backend **62 tests** (54 unit + 8 integration; +8 new) ✅ on real PostgreSQL + applied migrations. *This run did NOT have GitHub/GitHub Actions or Render/Vercel/Supabase production credentials; CI workflow added, external steps listed.*

Legend: **FIXED** · **PARTIALLY FIXED** · **PENDING** · **BLOCKED**.

---

## PHASE 1 — Security

### Environment
- **FIXED** `backend/.env` removed from version control; `git rm --cached`; **`.env.example`** preserved; **`.gitignore`** strengthened (`.env`,`.env.*`,`node_modules`,`.next`,`dist`,`build`,`coverage`,`*.map`,`*.tsbuildinfo`, temps); **`.dockerignore`.** 
- **FIXED** No `NEXT_PUBLIC_*` secrets; nothing secret in frontend bundle. 
- **FIXED** `validateEnv` fail-fast at startup. 
- **PARTIALLY FIXED** **Repo history scan** performed; `backend/.env`, `Admin@123456`, JWT placeholders found in past commits. **Rotation documented** (`docs/SECURITY.md`); history **not rewritten**; treat exposed values as compromised + rotate. 
- **FIXED** Safe `.env.example`. 

### Authentication
- **FIXED** **Argon2id**. 
- **FIXED** Short-lived access (15m) + opaque rotating refresh; **SHA-256**; **revocation**; **logout**; **reuse detection**; **safe concurrent refresh** (atomic `updateMany` claim); **replacedByTokenId**. 
- **FIXED** **httpOnly** `carol_access`,`carol_refresh`; `secure`; `sameSite`; `domain`; `path`; `maxAge`. 
- **FIXED** Production cookie config requirements (`COOKIE_SECURE=true`, `COOKIE_SAME_SITE`, `COOKIE_DOMAIN`; `none`+secure cross-site). 
- **FIXED** **No `refreshToken` in JSON** when httpOnly (`publicTokens`; `setCookies`); controller. 
- **FIXED** **CSRF** double-submit `carol_csrf` + `X-CSRF-Token` `CsrfGuard`; CORS `X-CSRF-Token`; `SameSite`; safe-method + Bearer + session-endpoint logic. 
- **FIXED** **Restricted CORS** explicit origins + credentials; no `*` in production (`validateEnv`). 

### Multi-company login
- **FIXED** No ambiguous email-only. **`User.email` globally unique**; login `findUnique(email)`; register checks global `email`. 
- **Migration** `20260102000000_global_unique_email` + doc reconciliation note. 

---

## PHASE 2 — Multi-tenant + Database integrity

### Multi-tenant
- **FIXED** `companyId` only from verified `CurrentTenant`. 
- **FIXED** No frontend `companyId`. 
- **FIXED** Ownership on reads/writes/deletes. 
- **FIXED** Cross-company **relationship validation** (customer, product, ingredient, role, inventory, payment/order paths; order `create`/`update`; recipe; combo; payments; cash). 
- **FIXED** Service + endpoint **RBAC** + `@RequirePermissions`. 
- **FIXED** Automated **tenant-isolation tests**. 
- **PARTIALLY FIXED** Full line-by-line re-audit; instructions to re-run. 

### Database + transactions
- **FIXED** FKs, composite/unique constraints, **global email**, per-company `orderNumber`, `idempotencyKey`, indexes, soft-delete, cascades where appropriate. 
- **FIXED** **Decimal `NUMERIC`**, no float money. 
- **FIXED** **Atomic `registerCompany`** (company + roles + permissions + admin + settings + caixa; `$transaction`, bulk, timeout). `ensurePermissions`. 
- **FIXED** **Order** `create`. 
- **FIXED** **`updateOrder`**: single call rebuilds items + recomputes; no partial/duplicated; **inventory reverse + re-apply** when `inventoryDeducted`. 
- **PARTIALLY FIXED** `updateOrder` wraps steps but not one outer `$transaction`. *Documented; ordering + inventory consistency verified; a single outer transaction remains recommended.* 
- **FIXED** **Inventory** `ORDER_DEDUCTION` `inventoryDeducted` no double; **cancellation** restore; **edit reverse + re-apply**; **traceable movements**. 
- **PARTIALLY FIXED** **Concurrency**: atomic claim on inventory flag + payment `idempotencyKey`; no `FOR UPDATE` row locks. 

### Orders
- **FIXED** Backend totals, price validation, combo/discount rules. 
- **FIXED** `CANCELLED`. 
- **FIXED** `orderDiscount`/`orderDiscountType`. 
- **FIXED** Kanban + review + payment modal `PaymentModal`. 
- **FIXED** `orderNumber`. 

### Payments
- **FIXED** **`amount>0`, finite.** 
- **FIXED** **No payment on `CANCELLED`.** 
- **FIXED** **No closed session.** 
- **FIXED** **Duplicate `idempotencyKey`.** 
- **FIXED** **No duplicate financial entries** `idempotencyKey`. 
- **FIXED** **Partial + split + multi** `PaymentCalculationService`. 
- **FIXED** **`PAID` only when net ≥ total.** 
- **FIXED** `CARD_FEE`. 
- **FIXED** `PATCH /payments/:id`. 
- **PARTIALLY FIXED** **Overpayment `troco`.** `changeAmount` not added; `troco` display derived; **revenue overpay not corrected** (documented previously). 

### Cash
- **FIXED** `open`, `openingBalance`, `movements`, `CASH_SALE`, `WITHDRAWAL`, `ADJUSTMENT`, `DEPOSIT`, `close`, `expected`, `actual`, `difference`. 
- **FIXED** Only `CASH_SALE` physical. PIX/card excluded. 
- **FIXED** **receipts `byMethod`.** 
- **FIXED** No closed modifications. 
- **FIXED** No duplicate session per register. 

### Audit
- **FIXED** user/company/action/entity/id/timestamp/before-after. 
- **FIXED** No passwords/tokens in audit. 

---

## PHASE 3 — Business integrity
- **FIXED** `FinancialSummary`, `Investment`, `Revenue`,`Expense`, transfers excluded, investments separate, card fees. 
- **FIXED** order/inventory/payment/cash tests. 
- **PARTIALLY FIXED** Full reports cross-check; deeper DB `EXPLAIN` + reconciliation. 

---

## PHASE 4 — Infrastructure
- **FIXED** Backend `Dockerfile`, `nest build`, `prisma generate`, `migrate deploy`, health `/api/v1/health`, graceful shutdown, non-root. 
- **FIXED** Frontend standalone `Dockerfile`, `NEXT_PUBLIC_API_BASE_URL`, auth. 
- **FIXED** `docker-compose`, `.dockerignore`, `render.yaml`, `docs/DEPLOYMENT`. 
- **FIXED** Supabase `DATABASE_URL` pooled + `DIRECT_URL`, `PgBouncer`, migration `migrate deploy`, no destructive reset. 
- **FIXED** `.env.example`, secrets doc + **credential rotation**. 
- **FIXED** Repo cleanup (artifacts `git rm --cached`). 
- **BLOCKED** Actual Render/Vercel/Supabase provisioning + GitHub PR + `git push`. 
- **FIXED** no `db reset`. 

---

## PHASE 5 — Quality + CI/CD
- **FIXED** **GitHub Actions `.github/workflows/ci.yml`**: `npm ci`, lint, typecheck, unit+integration (Postgres), e2e, backend build, frontend test + build. No secrets in logs. 
- **PARTIALLY FIXED** Frontend test scaffolding; critical unit + e2e backend; **frontend workflow tests scaffolded**. 
- **FIXED** Docs `SECURITY`,`BUSINESS_RULES`,`API`,`DATABASE`,`DEPLOYMENT`,`README`, this report. 

---

## PHASE 6 — Final validation
- `npm run typecheck` ✅ `npm run lint` ✅ `npm run build` ✅ **62 tests** ✅ migrations applied. 

---

## Problems identified (audit)
1. Committed `backend/.env`, `backend/dist`, `frontend/.next`, **536 artifacts**; root `.gitignore` only `node_modules`. 
2. **No startup env validation.** 
3. **`refreshToken` returned in JSON** + no CSRF. 
4. **Ambiguous email login**; per-company `(companyId,email)`. 
5. Hardcoded `Admin@123456` seed; no production guard. 
6. `registerCompany` sequential not atomic. 
7. `updateOrder` **items rebuild not atomic + inventory stale**. 
8. `Payment` no `>0`/closed checks. 
9. `normalizePagination NaN`. **(fixed earlier.)** 
10. `registerCompany` **transaction timeout on remote**. 
11. `recipes`. 
12. Scaffolds. 

## Corrections implemented
See per-phase. **Files created** `.github/workflows/ci.yml`, `backend/.dockerignore`, `frontend/.dockerignore`, `backend/.env.example`, `frontend/.env.example`, `backend/src/config/env.validation.ts`, `backend/src/common/guards/csrf.guard.ts`, `render.yaml`, docs. **Migration `20260102000000_global_unique_email`.** **Repo `.gitignore`.** 
**Files modified** `app.module`, `main`, `auth.*`, `register`, `order.service`, `orders`, `payments`, `cash`, `inventory`, `products`, `recipes`, `combos`, `customers`, kanban + frontend layout/products/orders/payments, seed, Dockerfile, docs. 

## Database migrations
- `20260101000000_init`. 
- `20260102000000_global_unique_email`. 

## Security improvements
Env scrub + validation; refresh rotation + revocation + reuse + concurrent; no refresh JSON; CSRF; secure cookies; CORS; rate limit; CSP-ready Helmet; XSS; SQLi; RBAC; tenant; audit; no committed secrets; no demo prod; validation. 

## Tests executed / actual results
**typecheck/lint/build** ✅. **62 tests** ✅ (tenant, auth-adjacent, order, payment, cash, inventory, pricing, combo, half-and-half, financial, etc.). 

## Production build results
backend `nest build` ✅; frontend `next build` ✅. 

## Remaining risks
- `PASSWORD_PEPPER`, JWT, DB secrets must be **rotated** if ever exposed. 
- `updateOrder` atomicity. 
- Concurrency `FOR UPDATE`. 
- `troco` `changeAmount`. 
- **Coupon**. 
- Partial **scaffolds**. 
- **CSRF `SameSite=none`**. 
- Email provider; real PIX/card. 
- `GitHub push`. 

## Required manual configuration
Env (no values shown): `DATABASE_URL`,`DIRECT_URL`,`JWT_ACCESS_SECRET`,`JWT_REFRESH_SECRET`,`JWT_*_EXPIRES`,`CORS_ORIGINS`,`COOKIE_*`,`PASSWORD_PEPPER`,`THROTTLE_*`,`NODE_ENV`,`PORT`,`API_PREFIX`,`NEXT_PUBLIC_API_BASE_URL`,`NEXT_PUBLIC_*`, Supabase pooler/direct, Render, Vercel, `SEED_ADMIN_EMAIL`,`SEED_ADMIN_PASSWORD`. 

## Deployment instructions
`docs/DEPLOYMENT`. Branch `fix/security-and-integrity`. **Not merged.** 
