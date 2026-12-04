# CAROL — API

Base URL `/api/v1`. Swagger UI `/api/v1/docs`, raw OpenAPI `/api/v1/openapi.json`. Responses wrapped `{ success, data, timestamp }`; errors `{ statusCode, message, error, path, timestamp }`. Auth via `Authorization: Bearer <accessToken>` or `carol_access` httpOnly cookie. Refresh via `POST /auth/refresh` (rotating). Rate-limited. DTO-validated.

## Modules & endpoints

**Auth** `POST /auth/register-company` · `POST /auth/login` · `POST /auth/refresh` · `POST /auth/logout` · `POST /auth/forgot-password` · `POST /auth/reset-password` · `GET /auth/me`
**Companies** `GET /companies/me` · `PATCH /companies/me`
**Users** `GET/POST /users` · `PATCH /users/:id` · `PATCH /users/:id/deactivate`
**Roles** `GET/POST /roles` · `PATCH /roles/:id/permissions`
**Permissions** `GET /permissions`
**Customers** `GET/POST /customers` · `GET/PATCH/DELETE /customers/:id`
**Categories** `GET/POST /categories` · `PATCH/DELETE /categories/:id`
**Products** `GET/POST /products` · `GET/PATCH/DELETE /products/:id`
**Ingredients** `GET/POST /ingredients` · `PATCH /ingredients/:id` · `POST /ingredients/:id/purchases`
**Recipes** `GET/PUT /recipes/product/:productId`
**Pricing** `POST /pricing/order-calculate` · `POST /pricing/product-cost` · `POST /pricing/half-and-half`
**Combos** `GET /combos` · `PUT /combos/:id` · `POST /combos/:id/calculate`
**Orders** `GET/POST /orders` · `GET /orders/:id` · `PATCH /orders/:id/status` · `POST /orders/:id/cancel` · `POST /orders/:id/duplicate`
**Payments** `GET /payments` · `GET /payments/order/:orderId` · `POST /payments` · `POST /payments/:id/confirm-pix` · `POST /payments/refund`
**Cash** `GET /cash-register/current` · `GET /cash-register/registers` · `GET /cash-register/sessions` · `GET /cash-register/sessions/:id/movements` · `POST /cash-register/open` · `POST /cash-register/:id/movement` · `POST /cash-register/:id/close`
**Inventory** `GET /inventory` · `GET /inventory/movements` · `POST /inventory/:id/adjust|entry|exit`
**Financial** `GET /financial/summary` · `GET/POST /financial/expenses` · `DELETE /financial/expenses/:id` · `GET/POST /financial/investments` · `PATCH /financial/investments/:id/repayments`
**Reports** `GET /reports/sales?format=csv` · `/reports/products` · `/reports/profit-loss` · `/reports/cash` · `/reports/card-fees`
**Deliveries** `GET /deliveries` · `PATCH /deliveries/:id/status`
**Settings** `GET/PATCH /settings` · `GET/PUT /settings/card-fees`
**Audit** `GET /audit`
**Health** `GET /health` (public)

## Pagination / filtering / sorting
`?page&pageSize&search&sortBy&sortOrder`, plus domain filters. Lists return `{ data, meta:{page,pageSize,total,totalPages} }`.

## Idempotency
Send `X-Idempotency-Key` / `idempotencyKey` on payments, refunds, order creation. Duplicate keys return the original record; no duplicate financial entries.

## Permissions
`orders.create/view/edit/cancel`, `cash.open/close/adjust/view`, `products.create/view/edit/delete`, `ingredients.manage`, `inventory.manage/view`, `recipes.manage`, `pricing.view/manage`, `combos.manage`, `payments.view/create/refund`, `financial.view/manage`, `expenses.manage`, `investments.manage`, `reports.view/export`, `users.manage`, `roles.manage`, `settings.manage/view`, `customers.view/manage`, `audit.view`. Enforced server-side. Roles: OWNER, ADMIN, MANAGER, CASHIER, ATTENDANT, PRODUCTION, FINANCIAL.
