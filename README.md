# CAROL — Smart Business Management
Multi-tenant SaaS business management platform for small businesses, restaurants, bakeries, delivery. **TypeScript everywhere.** pt-BR, BRL, America/Recife (configurable). Frontend Next.js → Vercel; Backend NestJS+Prisma+PostgreSQL → Render Docker; DB Supabase. REST `/api/v1`. See `docs/`.

## Docker Compose (local)
```bash
cp .env.example .env
docker compose up -d --build      # db + backend:3001 + frontend:3000 (migrations auto)
```
## Local dev
```bash
npm install
cp backend/.env.example backend/.env   # set DATABASE_URL/DIRECT_URL
cp frontend/.env.example frontend/.env
cd backend && npx prisma migrate dev && npx prisma generate && npm run prisma:seed && cd ..
npm run dev
```
## Commands
install `npm install` · dev `npm run dev` · **migrate `npx prisma migrate deploy`** (local `npx prisma migrate dev`) · seed `npm run db:seed` · **test `npm test`** · lint `npm run lint` · **typecheck `npm run typecheck`** · build `npm run build` · prod `docker compose up -d --build`.
**Deploy**: Render Docker `backend/Dockerfile` (`prisma migrate deploy` + start, health `/api/v1/health`; `render.yaml` Blueprint included) + Vercel root `frontend`. Supabase `DATABASE_URL` (pooled :6543 + `pgbouncer=true`) + `DIRECT_URL` (**session pooler :5432 `aws-0-REGIAO.pooler.supabase.com`, NOT `db.<ref>.supabase.co`**; user `postgres.<ref>`). Full steps: `docs/DEPLOYMENT.md`.
## Docs
`docs/ARCHITECTURE.md` `DATABASE.md` `API.md` `SECURITY.md` `DEPLOYMENT.md` `BUSINESS_RULES.md`. Swagger `/api/v1/docs`.


## Fotos dos produtos no cardápio

O upload das fotos usa o Supabase Storage. No projeto Supabase, crie um bucket chamado `product-images` e marque-o como **Public bucket** para que o cardápio consiga exibir as imagens. No serviço do backend no Render, configure as variáveis:

- `SUPABASE_URL`: URL do projeto Supabase.
- `SUPABASE_SERVICE_ROLE_KEY`: chave de serviço (mantenha somente no backend; nunca use prefixo `NEXT_PUBLIC_`).
- `SUPABASE_STORAGE_BUCKET`: `product-images` (opcional, pois este é o padrão).

O endpoint aceita imagens JPG, PNG e WEBP de até 5 MB e organiza os arquivos por empresa.
