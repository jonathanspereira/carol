# CAROL — Smart Business Management

Multi-tenant SaaS business management platform for small businesses, restaurants, bakeries, delivery and commercial operations. Brazilian Portuguese UI, BRL, `America/Recife` (configurable). **All application source is TypeScript.**

- **Frontend**: Next.js 14 App Router + React + Tailwind + React Hook Form + Zod + TanStack Query + Lucide. → Vercel.
- **Backend**: NestJS 10 + Prisma 5 + PostgreSQL + JWT (access + refresh rotation) + Argon2id + RBAC + Swagger + rate limiting. → Render Docker. REST `/api/v1`.
- **Database**: PostgreSQL (Supabase) + Prisma migrations, NUMERIC money, transactions, tenant isolation.
- **Infra**: Docker + Docker Compose, production Dockerfiles, health checks, `.env`.

## Strict component-based architecture
See `docs/ARCHITECTURE.md`. Backend organized by domain module; dedicated domain services (OrderPricing, ProductCost, ComboPricing, HalfAndHalfPricing, PaymentCalculation, CardFeeCalculation, CashReconciliation, InventoryDeduction, FinancialSummary, InvestmentBalance, Refund). Frontend feature-based + reusable UI kit. No monolithic files; target 100–200 lines/file. No floats for money (`decimal.js` + NUMERIC). Backend recomputes & validates all totals; never trusts frontend; never trusts frontend tenant ids; backend-only permissions. **Do not use mock data in production.**

## Quick start (Docker Compose)
```bash
cp .env.example .env
docker compose up -d --build      # db + backend(:3001) + frontend(:3000)
# backend applies Prisma migrations automatically
```
Stop: `docker compose down -v`.

## Local development (no Docker for app)
```bash
npm install                       # workspaces
# start PostgreSQL, then:
cp backend/.env.example backend/.env   # set DATABASE_URL/DIRECT_URL
cp frontend/.env.example frontend/.env

# Database
cd backend
npx prisma migrate dev            # create + apply migration
npx prisma generate
npm run prisma:seed               # seed demo data (non-production)
cd ..

npm run dev                       # frontend :3000 + backend :3001
```
Demo login after seed: `admin@carol.local` / `Admin@123456`.

## Exact commands
| Task | Command |
|---|---|
| Install dependencies | `npm install` |
| Start development | `npm run dev` (or `docker compose up --build`) |
| Run migrations | `npm run db:migrate` → `prisma migrate deploy`; local `cd backend && npx prisma migrate dev` |
| Seed database | `npm run db:seed` |
| Run tests | `npm test` (unit + integration; integration needs `DATABASE_URL`) |
| Backend tests | `npm test -w backend` ; e2e `npm run test:e2e -w backend` |
| Frontend tests | `npm test -w frontend` |
| Run lint | `npm run lint` |
| TypeScript checks | `npm run typecheck` |
| Build frontend | `npm run build:frontend` |
| Build backend | `npm run build:backend` |
| Start production containers | `docker compose up -d --build` |
| Deploy to Render | See `docs/DEPLOYMENT.md` — Docker Web Service, Dockerfile `backend/Dockerfile`, run `prisma migrate deploy`, env below |
| Deploy to Vercel | `cd frontend && vercel` (root `frontend`, `NEXT_PUBLIC_API_BASE_URL`, `npm run build`) |
| Connect Supabase | Set `DATABASE_URL` (pooled :6543 + `pgbouncer=true`) + `DIRECT_URL` (:5432); `npx prisma migrate deploy`. See `docs/DEPLOYMENT.md` |

## Docs
`docs/ARCHITECTURE.md` · `docs/DATABASE.md` · `docs/API.md` · `docs/SECURITY.md` · `docs/DEPLOYMENT.md` · `docs/BUSINESS_RULES.md`.
Swagger: `GET /api/v1/docs`.

## Required environment variables
**Backend**: `DATABASE_URL`, `DIRECT_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `JWT_ACCESS_EXPIRES_IN`, `JWT_REFRESH_EXPIRES_IN`, `CORS_ORIGINS`, `NODE_ENV`, `PORT`, `API_PREFIX`, `COOKIE_*`, `THROTTLE_*`, `PASSWORD_PEPPER`.
**Frontend**: `NEXT_PUBLIC_API_BASE_URL`, `NEXT_PUBLIC_APP_NAME`, `NEXT_PUBLIC_DEFAULT_TIMEZONE`, `NEXT_PUBLIC_DEFAULT_LOCALE`, `NEXT_PUBLIC_DEFAULT_CURRENCY`.
**Compose**: `POSTGRES_*`. Full template in `.env.example`. Generate secrets `openssl rand -base64 48`. **Never commit real secrets.**
