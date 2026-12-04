# CAROL — Security

OWASP-aligned. Backend is sole authority for authn/authz.

- **Argon2id** password hashing (`argon2.argon2id`, optional pepper). No plaintext.
- **JWT access** (short, 15m) + **refresh rotation**: opaque random refresh tokens, stored SHA-256, httpOnly+secure+SameSite cookies, reuse detection revokes chain, logout revokes, password reset revokes all sessions. `PasswordResetToken` hashed + expiring + single-use.
- **RBAC**: granular permissions enforced server-side (`PermissionsGuard`) + role guard. Never trust frontend permissions.
- **Tenant isolation**: `companyId` from verified token only; every query filtered; ownership checks before read/update/delete. Automated tenant-isolation tests.
- **Validation**: global `ValidationPipe` (`whitelist`, `forbidNonWhitelisted`, `transform`) + Zod on frontend. Parameterized Prisma (SQL-injection safe).
- **XSS**: React escaping; no `dangerouslySetInnerHTML`; CSP-ready.
- **CSRF**: SameSite cookies; refresh requires POST; CORS allowlist w/ credentials.
- **Headers**: Helmet (HSTS, no-sniff, frameguard, etc.).
- **Rate limiting**: `@nestjs/throttler` global; stricter on auth.
- **Secrets**: env only; never committed; `.env.example` placeholders; DB creds server-side only; no secrets in frontend bundle.
- **Audit logs**: sensitive actions (`auth.*`, `order.*`, `payment.*`, `cash.*`, `inventory`, role changes) in `AuditLog`.
- **Errors**: no internal leakage on 5xx; structured logs.
- **PIX**: manual operator confirmation; no fake terminal integration. **Card fees** are expenses; advertised price never altered.

## Two hard lines (operational)
Never hide actions/tamper logs; never misrepresent identity. PII (CPF) stored server-side, not exposed to other tenants.

## Required env
See `.env.example`. Generate secrets: `openssl rand -base64 48`.
