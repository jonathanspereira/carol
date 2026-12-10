-- Admin store completion, coupon + UTM persistence, recurring fixed costs.
-- Additive, backwards compatible; no destructive changes.

CREATE TYPE "CouponType" AS ENUM ('VALUE', 'PERCENT');
CREATE TYPE "RecurrenceInterval" AS ENUM ('DAILY', 'WEEKLY', 'MONTHLY', 'QUARTERLY', 'YEARLY');

ALTER TABLE "CompanySettings"
  ADD COLUMN "closedDatesJson" JSONB,
  ADD COLUMN "deliveryAreasJson" JSONB;

ALTER TABLE "Order"
  ADD COLUMN "couponId" TEXT,
  ADD COLUMN "couponCode" VARCHAR(64),
  ADD COLUMN "couponDiscountAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
  ADD COLUMN "utm_source" VARCHAR(120),
  ADD COLUMN "utm_medium" VARCHAR(120),
  ADD COLUMN "utm_campaign" VARCHAR(160),
  ADD COLUMN "utm_content" VARCHAR(160),
  ADD COLUMN "utm_term" VARCHAR(160);

CREATE TABLE "Coupon" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "code" VARCHAR(64) NOT NULL,
    "name" VARCHAR(160),
    "type" "CouponType" NOT NULL DEFAULT 'VALUE',
    "value" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "expiresAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Coupon_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Coupon_companyId_code_key" ON "Coupon"("companyId", "code");
CREATE INDEX "Coupon_companyId_idx" ON "Coupon"("companyId");
CREATE INDEX "Coupon_companyId_active_idx" ON "Coupon"("companyId", "active");
CREATE INDEX "Order_companyId_couponCode_idx" ON "Order"("companyId", "couponCode");
CREATE INDEX "Order_couponId_idx" ON "Order"("couponId");

ALTER TABLE "Order" ADD CONSTRAINT "Order_couponId_fkey" FOREIGN KEY ("couponId") REFERENCES "Coupon"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "RecurringExpense" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "description" VARCHAR(200) NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "category" "ExpenseCategory" NOT NULL DEFAULT 'OPERATIONAL',
    "recurrence" "RecurrenceInterval" NOT NULL DEFAULT 'MONTHLY',
    "dueDate" TIMESTAMP(3),
    "active" BOOLEAN NOT NULL DEFAULT true,
    "lastRunAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "RecurringExpense_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "RecurringExpense_companyId_description_key" ON "RecurringExpense"("companyId", "description");
CREATE INDEX "RecurringExpense_companyId_idx" ON "RecurringExpense"("companyId");
CREATE INDEX "RecurringExpense_companyId_active_idx" ON "RecurringExpense"("companyId", "active");

ALTER TABLE "RecurringExpense" ADD CONSTRAINT "RecurringExpense_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
