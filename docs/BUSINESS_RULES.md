# CAROL — Business Rules

## Multi-tenancy
Every business record belongs to a `companyId`. Tenant derived from verified auth. No cross-company access.

## Money (decimal-safe)
No JS floats. PostgreSQL `NUMERIC`, `decimal.js`. BRL, pt-BR. 2dp currency, 4dp unit cost, 6dp quantities. Server computes/validates ALL totals; client totals are advisory.

## Orders
Statuses: DRAFT→PENDING→CONFIRMED→IN_PREPARATION→READY→OUT_FOR_DELIVERY→DELIVERED→COMPLETED, CANCELLED. **Operational status ≠ payment status.** Delivered while payment pending allowed. Completing an order does NOT mark it paid. Backend recalculates subtotal/discount/additions/delivery/total. Every order item snapshots sale price + cost. Future cost changes never alter history. Order number per company (prefix+seq). Idempotent creation. Cancellation reverses inventory.

## Payments
PIX · CASH · DEBIT_CARD · CREDIT_CARD. Full/partial/split/multiple per order; payments after creation; additional payments; refunds; history. Statuses PENDING/PARTIALLY_PAID/PAID/PARTIALLY_REFUNDED/REFUNDED. **Paid only when net receipts ≥ total.** Unpaid amounts are not received money. Idempotency prevents duplicates. PIX manually confirmed by authorized operator (no fake bank integration). No automatic terminal integration.

## Card fees
Configurable by method+cardType+installments: % + optional fixed. fee=gross*pct+fixed; net=gross-fee. **Fee is a financial expense; advertised product price never changes.** Gross/fee/net shown. Non-card → no fee.

## Cash register
Open with opening balance; deposits; withdrawals; authorized adjustments; cash sales; reconciliation; close. **Only physical cash affects physical cash. PIX + card are electronic, excluded.** expected = opening + cashSales + deposits − withdrawals + adjustments − cashRefunds; difference = actual − expected. Every movement: operator, timestamp, description, type. Open/close auditable. No multiple simultaneous sessions per register unless configured. Critical ops transactional.

## Pricing & costing (ProductCostService)
Ingredients + units + conversion + waste + recipe yield + labor + packaging + indirect + fixed/gas/electricity allocation + profit margin → total cost + suggested price. **Historical order cost snapshots are immutable; later ingredient price changes don't affect past profit.**

## Combos
Multiple products + quantities + optional + add-ons + customization + promo/fixed price + % discount. Computes individual total, combo price, total cost, discount, profit, margin. Backend validates.

## Half-and-half pizza
Two flavors. **Price = (A + B)/2. Cost = (costA×0.5)+(costB×0.5).** Shared ingredients not duplicated. Optional crust, addons, sizes, customizations. Historical snapshot. Backend computes + validates.

## Inventory
Ingredient + product stock. Purchases (converted to base unit, moving-average cost). Exits, adjustments, min alerts, movement history, valuation. Deduction configurable by workflow status. **Idempotent: repeated status updates never double-deduct.** Transactional. Half-and-half uses 0.5 each flavor. Cancellation restores. Every movement auditable.

## Financial
Revenue · expenses · operational costs · purchases · card fees · cash movements · **personal investments (separate, not revenue)** · investment repayments (reduce outstanding) · owner compensation · bank · physical cash · PIX. **Cash flow ≠ profit. Equipment = investment/asset, not operating expense.** No duplicate entries. Cash/bank/PIX/card classified. **Unpaid order amounts ≠ received.** **Transfers between own accounts aren't revenue/expense.** Dashboard: total revenue, daily average, total costs, labor, profit, total investments, repaid, outstanding, available balance. Filters daily/weekly/monthly/custom + payment method/product/category.

## Refunds
Validated against refundable; reverse financial entries; cash refunds return physical cash; idempotent; status updated.

## RBAC
OWNER/ADMIN/MANAGER/CASHIER/ATTENDANT/PRODUCTION/FINANCIAL. Granular permissions. Backend-only. Admin user mgmt; activation/deactivation.

## Settings
Per-company independent. pt-BR, BRL, `America/Recife` (configurable tz), CNPJ, business hours, payment methods, card fees, tax, indirect/gas/electricity allocation, order numbering, inventory policy, roles.
