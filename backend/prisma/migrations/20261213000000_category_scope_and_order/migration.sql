CREATE TYPE "CategoryType" AS ENUM ('PRODUCT', 'INGREDIENT');
ALTER TABLE "Category" ADD COLUMN "type" "CategoryType" NOT NULL DEFAULT 'PRODUCT';

-- Preserve existing ingredient classifications while separating product categories.
DROP INDEX IF EXISTS "Category_companyId_name_key";
INSERT INTO "Category" ("id", "companyId", "name", "type", "slug", "color", "active", "sortOrder", "createdAt", "updatedAt", "deletedAt")
SELECT gen_random_uuid()::text, c."companyId", c."name", 'INGREDIENT', c."slug", c."color", c."active", c."sortOrder", c."createdAt", c."updatedAt", c."deletedAt"
FROM "Category" c
WHERE EXISTS (SELECT 1 FROM "Ingredient" i WHERE i."categoryId" = c."id");

UPDATE "Ingredient" i
SET "categoryId" = ingredient_category."id"
FROM "Category" old_category
JOIN "Category" ingredient_category
  ON ingredient_category."companyId" = old_category."companyId"
 AND ingredient_category."name" = old_category."name"
 AND ingredient_category."type" = 'INGREDIENT'
WHERE i."categoryId" = old_category."id";

CREATE UNIQUE INDEX "Category_companyId_type_name_key" ON "Category"("companyId", "type", "name");
CREATE INDEX "Category_companyId_type_sortOrder_idx" ON "Category"("companyId", "type", "sortOrder");
