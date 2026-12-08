# CAROL — Database
PostgreSQL + Prisma. `schema.prisma`. **Multi-tenant `companyId`.** `NUMERIC`. FKs + composite uniques + `@unique`. Migrations `prisma/migrations`. 
- `20260101000000_init`
- `20260102000000_global_unique_email` (**drop `User(companyId,email)` unique; add global `User.email` unique**) 
**User email globally unique.** 
**Orders atomic.** `OrderItem` `snapshot`. `Order` `inventoryDeducted`. `Payment/Refund/Order.idempotencyKey`. **Cash `CashSession`.** **Inventory** `currentQuantity` + `InventoryMovement`. 
**Migration strategy (Supabase)** `DATABASE_URL` pooled :6543 + `pgbouncer=true`; `DIRECT_URL` session pooler :5432. `npx prisma migrate deploy`. **No `migrate reset` / `db push --force-reset` / destructive** in production. **Backups PITR.** 
**`orderNumber`.** **Audit.** 
**NOTE:** `20260102000000_global_unique_email` requires no duplicate emails across companies before applying; check `SELECT email FROM "User" GROUP BY email HAVING count(*)>1`. Production must reconcile duplicates first.
