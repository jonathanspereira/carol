-- Multi-company login safety: e-mails are globally unique (removes ambiguous email-only lookup).
ALTER TABLE "User" DROP CONSTRAINT IF EXISTS "User_companyId_email_key";
DROP INDEX IF EXISTS "User_companyId_email_key";
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
