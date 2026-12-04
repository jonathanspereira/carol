# CAROL — Deployment
Independently deployable frontend + backend.

## Local (Docker Compose)
```
cp .env.example .env && docker compose up -d --build && docker compose down -v
```
Backend `CMD` runs `prisma migrate deploy && node dist/main.js`. Healthcheck `GET /api/v1/health`. Graceful shutdown. Non-root. `.dockerignore` keeps `.env`/`node_modules` out of images. `.env` is **not** copied into images.

## Backend → Render (Docker Web Service)
**Blueprint**: root `render.yaml`. Or manual: New → Web Service → Docker, **Dockerfile `backend/Dockerfile`**, context `./backend`, **Port 3001**, health `/api/v1/health`. CMD runs `prisma migrate deploy && node dist/main.js`. `prisma generate` at build needs `DATABASE_URL`/`DIRECT_URL` **present** (dummy OK at build; real at runtime).
Env: `DATABASE_URL` (Supabase pooled 6543 + `pgbouncer=true`), `DIRECT_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `CORS_ORIGINS=https://<vercel-domain>`, `NODE_ENV=production`, `COOKIE_SECURE=true`, `COOKIE_SAME_SITE=none`, `PASSWORD_PEPPER`, `THROTTLE_*`. `openssl rand -base64 48`. No `npm ci` needed (no own lock; `npm install`). Same region as DB. SIGTERM graceful.

## Frontend → Vercel
Root `frontend`, Next.js, `npm run build`, output standalone. Env: `NEXT_PUBLIC_API_BASE_URL=https://<render>/api/v1`, `NEXT_PUBLIC_APP_NAME=CAROL`, `NEXT_PUBLIC_DEFAULT_TIMEZONE=America/Recife`, `NEXT_PUBLIC_DEFAULT_LOCALE=pt-BR`, `NEXT_PUBLIC_DEFAULT_CURRENCY=BRL`. **No secrets in `NEXT_PUBLIC_*`.** Set backend `CORS_ORIGINS` to Vercel prod + preview. Cross-site cookies `COOKIE_SAME_SITE=none; COOKIE_SECURE=true`, or use `Authorization: Bearer`.

## Database → Supabase (P1001 fix)
Use **pooler**, NOT `db.<ref>.supabase.co`. Supabase → Project Settings → Database → Connection string → **Transaction pooler / Session pooler**.
- **P1001 `Can't reach database server at db.<ref>.supabase.co:5432`** = direct host is **IPv6-only on free tier**; Render needs **IPv4**. Fix below (or enable Supabase IPv4 add-on). 
```
DATABASE_URL=postgresql://postgres.YOUR_REF:PASS@aws-0-REGION.pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=1
DIRECT_URL=postgresql://postgres.YOUR_REF:PASS@aws-0-REGION.pooler.supabase.com:5432/postgres
```
Username **`postgres.YOUR_REF`**. `DIRECT_URL` = **session pooler :5432**, never `db.<ref>.supabase.co`. Copy host from dashboard. URL-encode password. `schema=public`.
`npx prisma migrate deploy`. Backups PITR + daily + test restore. RLS defense-in-depth. `service_role` server-side only.

## CI
`npm run typecheck` `lint` `test` `build` `docker build`; `prisma migrate deploy`; seed non-prod `npm run db:seed`.
