ALTER TABLE "CompanySettings"
  ADD COLUMN "storePaused" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "storePausedAt" TIMESTAMP(3),
  ADD COLUMN "storePausedBy" TEXT,
  ADD COLUMN "storePauseReason" VARCHAR(300);
