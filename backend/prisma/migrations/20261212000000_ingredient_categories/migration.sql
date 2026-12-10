ALTER TABLE "Ingredient" ADD COLUMN "categoryId" TEXT;

CREATE INDEX "Ingredient_categoryId_idx" ON "Ingredient"("categoryId");

ALTER TABLE "Ingredient"
ADD CONSTRAINT "Ingredient_categoryId_fkey"
FOREIGN KEY ("categoryId") REFERENCES "Category"("id")
ON DELETE SET NULL ON UPDATE CASCADE;
