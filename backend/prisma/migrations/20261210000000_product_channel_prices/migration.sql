-- Independent sale prices per sales channel. Existing records keep using salePrice/comboPrice.
ALTER TABLE "Product" ADD COLUMN "channelPrices" JSONB;
ALTER TABLE "Combo" ADD COLUMN "channelPrices" JSONB;
