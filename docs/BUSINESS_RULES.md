# CAROL — Business Rules

## Money
Decimal-safe `decimal.js` + PostgreSQL `NUMERIC`. No JS floats. BRL pt-BR. Server recomputes/validates **all** totals; never trust frontend. Prices validated. Discounts order-level `VALUE`/`PERCENT`, never negative; discount cap. Historical immutable `OrderItem` + `OrderItemSnapshot`. 

## Orders (lifecycle)
`DRAFT→PENDING→CONFIRMED→IN_PREPARATION→READY→OUT_FOR_DELIVERY→DELIVERED→COMPLETED`, `CANCELLED`. **Operational ≠ payment.** **5-char alphanumeric** per-company order number. Order update rebuilds items + recomputes totals **atomically**; **`PATCH` re-prices from catalog**. `updateOrder`. 

### Kanban (frontend)
`EM_ANALISE`(DRAFT/PENDING/CONFIRMED) `EM_PREPARO` `PRONTO` `EM_ENTREGA` `FINALIZADOS`. Accept→`IN_PREPARATION`. `Aceitar e receber pagamento`. `Pagamento`. `PaymentModal`. Optimistic status + server confirm + rollback. 

## Payments
PIX/CASH/DEBIT/CREDIT. Full/partial/split. **`PAID` only when net receipts ≥ total.** `PARTIALLY_PAID`. **Card fee** `% + fixed`; expense; advertised price unchanged. **PIX** `confirmed`. **Idempotency**. **Refunds**. **Amount `>0`.** Reject payment on `CANCELLED`. No payments into `CLOSED`. `PATCH /payments/:id`. 

## Cash
Open `openingBalance`. `CASH_SALE` `CASH_REFUND` `DEPOSIT` `WITHDRAWAL` `ADJUSTMENT`. `openedAt/closedAt`, operator. `expected = opening + sales + deposits − withdrawals + adjustments − refunds`. `actual`, `difference`. `PREVENT multiple sessions`. **Only physical `CASH_SALE` affects physical cash. PIX + card separate.** **Receipts summary `byMethod`** + totals at close. No modifications to closed. 

## Inventory
Movements `PURCHASE`,`SALE`,`ORDER_DEDUCTION`,`RETURN`,`ADJUSTMENT`,`LOSS`. Consume from recipe + waste + yield + conversion. **Deduct once** `inventoryDeducted`. Status trigger. **Cancel restore**. **Edit order items reverse + re-apply** `inventoryDeducted`. Concurrency safety. Half-and-half. Stock tracking. **`orderDetails`.** 

## Financial
**Revenue** vs **operational expenses** vs **investments** vs **transfers** vs **owner compensation** vs **investment repayments**. Unpaid ≠ received. Transfers not revenue/expense. No double counting. `cardFee`. `Cash`/`Bank`/`PIX`/`Card`. `InvestmentBalance`. `FinancialSummary`. 

## Audit
user/company/action/entity/id/timestamp/changes; no credentials.
