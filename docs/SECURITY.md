# CAROL — Security

OWASP-aligned. Backend is sole authority. 

## Environment
`.env` is **not committed**; `.env.example` has placeholders. `.gitignore` excludes `.env`, `.env.*`, `*.map`, build output. `.dockerignore`. **Fail-fast `validateEnv`**: required `DATABASE_URL`, `DIRECT_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`. **Production**: secrets ≥32 chars + non-placeholder; `CORS_ORIGINS` explicit (no `*`/localhost); `COOKIE_SECURE=true`. Secrets only server-side; nothing secret in `NEXT_PUBLIC_*`. **No secrets in logs/audit.**

### Credential rotation (required if any secret was ever exposed)
1. `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` → `openssl rand -base64 48`; redeploy. (Refresh tokens in DB should be revoked: `UPDATE "RefreshToken" SET "revokedAt"=now() WHERE "revokedAt" IS NULL`.)
2. `PASSWORD_PEPPER`. 
3. DB `POSTGRES_PASSWORD` / Supabase db password; update `DATABASE_URL`/`DIRECT_URL`. 
4. Any committed `.env`, demo admin password (`Admin@123456` found in repo **history**), `SEED_*`. 
5. `PASSWORD_RESET`, service keys. 
**Repo history scan** performed; history not rewritten. Treat anything ever committed as compromised. If `backend/.env` was ever pushed, remove from version control (`git rm --cached`) **and** rotate; `git filter-repo` only after team coordination. Committed `Admin@123456` removed from seed; demo seed no longer has hardcoded creds. **Repo history** secrets remain in past commits unless rewritten; rotation mandatory.

## Authentication
**Argon2id**. **JWT access** short-lived 15m. **Refresh** opaque 48-byte, **SHA-256** in DB, **rotation**, **revocation**, **logout**, **reuse detection** (revoked token re-presented revokes user chain), **safe concurrent refresh** (atomic `updateMany WHERE revokedAt IS NULL` claim; one winner), **httpOnly** `carol_access`/`carol_refresh`, `secure`, `sameSite`, `domain`, `path`, `maxAge`, `COOKIE_SECURE`. **Production cookie**: `COOKIE_SECURE=true`, `COOKIE_SAME_SITE=none` (cross-site Vercel+Render) + CSRF, or `lax` if same-site. **No `refreshToken` in JSON** when using httpOnly cookies. **Reset** hashed expiring single-use. **Password recovery** no user-enumeration. **CSRF**: double-submit `carol_csrf` + `X-CSRF-Token`; safe-method + Bearer bypass; `SameSite`. **CORS**: explicit allowlist + credentials. 

## Multi-company
**`companyId` only from verified JWT.** Every query filtered + ownership. Cross-tenant links validated. Permissions + roles server-side (`PermissionsGuard`,`RolesGuard`,`@RequirePermissions`,`@RequireRoles`). **Globally unique `User.email`** removes ambiguous email-only login. Tenant-isolation tests. 

## Validation
Global `ValidationPipe` `whitelist`,`forbidNonWhitelisted`,`transform`. Zod frontend. Prisma parameterization. **XSS** React escaping; Helmet. **Rate limiting**. **Audit**: user/company/action/entity/id/timestamp/changes; **no passwords/tokens/credentials**. **4xx** safe; **5xx** hidden. 

## Seed
No hardcoded admin. Non-production requires `SEED_ADMIN_EMAIL` + `SEED_ADMIN_PASSWORD`. **Production `seed` no-op**; secure admin onboarding `POST /auth/register-company`. No demo users in prod.
