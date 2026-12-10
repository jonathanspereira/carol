ALTER TABLE "Coupon"
  ADD COLUMN "singleUse" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "customerId" TEXT,
  ADD COLUMN "usedAt" TIMESTAMP(3),
  ADD COLUMN "loyaltyRedemptionId" TEXT;

CREATE UNIQUE INDEX "Coupon_loyaltyRedemptionId_key" ON "Coupon"("loyaltyRedemptionId");
ALTER TABLE "Coupon" ADD CONSTRAINT "Coupon_loyaltyRedemptionId_fkey"
  FOREIGN KEY ("loyaltyRedemptionId") REFERENCES "LoyaltyRedemption"("id") ON DELETE SET NULL ON UPDATE CASCADE;
