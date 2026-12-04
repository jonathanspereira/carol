# CAROL — Deployment

Independently deployable frontend + backend.

## Local (Docker Compose)
```
cp .env.example .env
docker compose up -d --build
# db (postgres:16) + backend (migrations auto `prisma migrate deploy`, :3001) + frontend (:3000)
docker compose down -v
```
Backend `CMD` runs `prisma migrate deploy && node dist/main.js`. Healthcheck `GET /api/v1/health`. Graceful shutdown enabled. Non-root user.

## Backend → Render (Docker Web Service)
- Dockerfile `backend/Dockerfile`, context `./backend`. Render runs CMD; set **Port 3001**.
- Build/Start handled in Dockerfile; health check `/api/v1/health`.
- Env: `DATABASE_URL` (Supabase pooled 6543 + `pgbouncer=true`), `DIRECT_URL` (5432), `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `CORS_ORIGINS=https://<your-vercel-domain>`, `NODE_ENV=production`, `COOKIE_SECURE=true`, `COOKIE_SAME_SITE=none`, `COOKIE_DOMAIN`, `PASSWORD_PEPPER`, `THROTTLE_*`.
- Generate secrets `openssl rand -base64 48`. Migrations run on container start. Region close to DB. Graceful shutdown on SIGTERM.
- **Blueprint**: a `render.yaml` is included — New → Blueprint. Or create a Docker Web Service manually: Dockerfile path `backend/Dockerfile`, context `./backend`. Secrets marked `sync:false` are filled in the dashboard.

## Frontend → Vercel
- Framework Next.js, root `frontend`. Build `npm run build`, output standalone. Vercel serves it.
- Env: `NEXT_PUBLIC_API_BASE_URL=https://<render-url>/api/v1`, `NEXT_PUBLIC_APP_NAME=CAROL`, `NEXT_PUBLIC_DEFAULT_TIMEZONE=America/Recife`, `NEXT_PUBLIC_DEFAULT_LOCALE=pt-BR`, `NEXT_PUBLIC_DEFAULT_CURRENCY=BRL`.
- Set backend `CORS_ORIGINS` to the Vercel production + preview domains. Cookies cross-site need `COOKIE_SAME_SITE=none; COOKIE_SECURE=true`, or use bearer tokens.

## Database → Supabase
- Create project, get pooled + direct strings. `DATABASE_URL=...pooler.supabase.com:6543/postgres?pgbouncer=true`, `DIRECT_URL=...:5432/postgres`. `schema=public`.
- Run migrations from CI/release: `npx prisma migrate deploy`. Backups: enable PITR + daily backups; test restores. Use Supabase RLS as defense-in-depth alongside app-level tenant checks. Keep `service_role` key server-side only.

## CI scripts
`npm run typecheck` · `npm run lint` · `npm test` · `npm run build` (both) · `docker build`. Migrations `npx prisma migrate deploy`. Seed (non-prod) `npm run db:seed`.
