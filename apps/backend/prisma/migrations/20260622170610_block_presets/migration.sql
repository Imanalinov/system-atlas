-- CreateEnum
CREATE TYPE "diagrams"."BlockFieldType" AS ENUM ('TEXT', 'LONG_TEXT', 'LINK', 'NUMBER', 'DATE', 'BOOLEAN', 'SELECT');

-- AlterTable
ALTER TABLE "diagrams"."DiagramNode" ADD COLUMN     "presetId" UUID;

-- CreateTable
CREATE TABLE "diagrams"."BlockPreset" (
    "id" UUID NOT NULL,
    "workspaceId" UUID,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "icon" TEXT NOT NULL,
    "accent" TEXT,
    "isSystem" BOOLEAN NOT NULL DEFAULT false,
    "createdById" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BlockPreset_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "diagrams"."BlockPresetField" (
    "id" UUID NOT NULL,
    "presetId" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "icon" TEXT,
    "type" "diagrams"."BlockFieldType" NOT NULL DEFAULT 'TEXT',
    "options" JSONB,
    "isRequired" BOOLEAN NOT NULL DEFAULT false,
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BlockPresetField_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "BlockPreset_workspaceId_idx" ON "diagrams"."BlockPreset"("workspaceId");

-- CreateIndex
CREATE UNIQUE INDEX "BlockPreset_workspaceId_key_key" ON "diagrams"."BlockPreset"("workspaceId", "key");

-- CreateIndex
CREATE INDEX "BlockPresetField_presetId_idx" ON "diagrams"."BlockPresetField"("presetId");

-- CreateIndex
CREATE UNIQUE INDEX "BlockPresetField_presetId_key_key" ON "diagrams"."BlockPresetField"("presetId", "key");

-- CreateIndex
CREATE INDEX "DiagramNode_presetId_idx" ON "diagrams"."DiagramNode"("presetId");

-- AddForeignKey
ALTER TABLE "diagrams"."DiagramNode" ADD CONSTRAINT "DiagramNode_presetId_fkey" FOREIGN KEY ("presetId") REFERENCES "diagrams"."BlockPreset"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "diagrams"."BlockPreset" ADD CONSTRAINT "BlockPreset_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "core"."Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "diagrams"."BlockPreset" ADD CONSTRAINT "BlockPreset_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "core"."User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "diagrams"."BlockPresetField" ADD CONSTRAINT "BlockPresetField_presetId_fkey" FOREIGN KEY ("presetId") REFERENCES "diagrams"."BlockPreset"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Системные пресеты уникальны по key среди записей без workspace (workspaceId IS NULL).
CREATE UNIQUE INDEX "BlockPreset_system_key_key" ON "diagrams"."BlockPreset"("key") WHERE "workspaceId" IS NULL;

-- Сид: системные пресеты блоков (генеричная таксономия service/database/external/component/queue/actor).
INSERT INTO "diagrams"."BlockPreset" ("id", "workspaceId", "key", "name", "icon", "accent", "isSystem", "createdById", "updatedAt")
VALUES
  (gen_random_uuid(), NULL, 'service', 'Service', 'Server', 'indigo', true, NULL, CURRENT_TIMESTAMP),
  (gen_random_uuid(), NULL, 'database', 'Database', 'Database', 'slate', true, NULL, CURRENT_TIMESTAMP),
  (gen_random_uuid(), NULL, 'external', 'External', 'Globe2', 'sky', true, NULL, CURRENT_TIMESTAMP),
  (gen_random_uuid(), NULL, 'component', 'Component', 'Component', 'violet', true, NULL, CURRENT_TIMESTAMP),
  (gen_random_uuid(), NULL, 'queue', 'Queue', 'Boxes', 'amber', true, NULL, CURRENT_TIMESTAMP),
  (gen_random_uuid(), NULL, 'actor', 'Actor', 'User', 'emerald', true, NULL, CURRENT_TIMESTAMP);
