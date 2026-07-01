-- Добавляет семейства refresh-сессий и связь ротации для обнаружения повторного использования token.
ALTER TABLE "core"."RefreshSession"
ADD COLUMN "familyId" UUID,
ADD COLUMN "replacedById" UUID;

UPDATE "core"."RefreshSession"
SET "familyId" = "id";

ALTER TABLE "core"."RefreshSession"
ALTER COLUMN "familyId" SET NOT NULL;

CREATE UNIQUE INDEX "RefreshSession_replacedById_key"
ON "core"."RefreshSession"("replacedById");

CREATE INDEX "RefreshSession_familyId_idx"
ON "core"."RefreshSession"("familyId");

ALTER TABLE "core"."RefreshSession"
ADD CONSTRAINT "RefreshSession_replacedById_fkey"
FOREIGN KEY ("replacedById")
REFERENCES "core"."RefreshSession"("id")
ON DELETE SET NULL
ON UPDATE CASCADE;
