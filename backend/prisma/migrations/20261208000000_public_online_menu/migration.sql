-- Public online menu configuration, online order source, combo line items, tracking token, and cash change-for.

-- CreateEnum
CREATE TYPE "OrderSource" AS ENUM ('INTERNAL', 'ONLINE');

-- AlterTable: CompanySettings
ALTER TABLE "CompanySettings"
  ADD COLUMN "publicMenuEnabled" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "publicMenuSlug" TEXT,
  ADD COLUMN "bannerUrl" TEXT,
  ADD COLUMN "publicDescription" TEXT,
  ADD COLUMN "contactPhone" TEXT,
  ADD COLUMN "whatsappNumber" TEXT,
  ADD COLUMN "publicAddress" TEXT,
  ADD COLUMN "deliveryEnabled" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "pickupEnabled" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "minimumOrderAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
  ADD COLUMN "defaultDeliveryFee" DECIMAL(14,2) NOT NULL DEFAULT 0,
  ADD COLUMN "freeDeliveryThreshold" DECIMAL(14,2),
  ADD COLUMN "estimatedPrepMinutes" INTEGER NOT NULL DEFAULT 30,
  ADD COLUMN "acceptingPublicOrders" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable: Order
ALTER TABLE "Order"
  ADD COLUMN "source" "OrderSource" NOT NULL DEFAULT 'INTERNAL',
  ADD COLUMN "trackingToken" TEXT;

-- AlterTable: OrderItem
ALTER TABLE "OrderItem"
  ADD COLUMN "comboId" TEXT;

-- AlterTable: Payment
ALTER TABLE "Payment"
  ADD COLUMN "changeFor" DECIMAL(14,2);

-- CreateIndex
CREATE UNIQUE INDEX "CompanySettings_publicMenuSlug_key" ON "CompanySettings"("publicMenuSlug");
CREATE UNIQUE INDEX "Order_trackingToken_key" ON "Order"("trackingToken");
CREATE INDEX "Order_companyId_source_idx" ON "Order"("companyId", "source");
CREATE INDEX "OrderItem_comboId_idx" ON "OrderItem"("comboId");

-- AddForeignKey
ALTER TABLE "OrderItem"
  ADD CONSTRAINT "OrderItem_comboId_fkey" FOREIGN KEY ("comboId") REFERENCES "Combo"("id") ON DELETE SET NULL ON UPDATE CASCADE;
