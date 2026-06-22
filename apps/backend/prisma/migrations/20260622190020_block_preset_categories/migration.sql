-- AlterTable
ALTER TABLE "diagrams"."BlockPreset" ADD COLUMN     "categoryId" UUID;

-- CreateTable
CREATE TABLE "diagrams"."BlockPresetCategory" (
    "id" UUID NOT NULL,
    "workspaceId" UUID,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "order" INTEGER NOT NULL DEFAULT 0,
    "isSystem" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BlockPresetCategory_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "BlockPresetCategory_workspaceId_idx" ON "diagrams"."BlockPresetCategory"("workspaceId");

-- CreateIndex
CREATE UNIQUE INDEX "BlockPresetCategory_workspaceId_key_key" ON "diagrams"."BlockPresetCategory"("workspaceId", "key");

-- CreateIndex
CREATE INDEX "BlockPreset_categoryId_idx" ON "diagrams"."BlockPreset"("categoryId");

-- AddForeignKey
ALTER TABLE "diagrams"."BlockPresetCategory" ADD CONSTRAINT "BlockPresetCategory_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "core"."Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "diagrams"."BlockPreset" ADD CONSTRAINT "BlockPreset_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "diagrams"."BlockPresetCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Системные категории уникальны по key среди записей без workspace (workspaceId IS NULL).
CREATE UNIQUE INDEX "BlockPresetCategory_system_key_key" ON "diagrams"."BlockPresetCategory"("key") WHERE "workspaceId" IS NULL;

-- Сид: системный сегмент Payments.
INSERT INTO "diagrams"."BlockPresetCategory" ("id", "workspaceId", "key", "name", "order", "isSystem", "updatedAt")
VALUES ('0a000000-0000-4000-8000-000000000001', NULL, 'payments', 'Payments', 0, true, CURRENT_TIMESTAMP);

-- Сид: системные пресеты сегмента Payments.
INSERT INTO "diagrams"."BlockPreset" ("id", "workspaceId", "categoryId", "key", "name", "icon", "accent", "isSystem", "createdById", "updatedAt")
VALUES
  ('0b000000-0000-4000-8000-000000000001', NULL, '0a000000-0000-4000-8000-000000000001', 'client', 'Client', 'User', 'emerald', true, NULL, CURRENT_TIMESTAMP),
  ('0b000000-0000-4000-8000-000000000002', NULL, '0a000000-0000-4000-8000-000000000001', 'merchant-backend', 'Merchant backend', 'Server', 'indigo', true, NULL, CURRENT_TIMESTAMP),
  ('0b000000-0000-4000-8000-000000000003', NULL, '0a000000-0000-4000-8000-000000000001', 'payment-gateway', 'Payment gateway', 'CreditCard', 'blue', true, NULL, CURRENT_TIMESTAMP),
  ('0b000000-0000-4000-8000-000000000004', NULL, '0a000000-0000-4000-8000-000000000001', 'bank-psp', 'Bank / PSP', 'Landmark', 'slate', true, NULL, CURRENT_TIMESTAMP),
  ('0b000000-0000-4000-8000-000000000005', NULL, '0a000000-0000-4000-8000-000000000001', 'threeds-acs', '3DS / ACS', 'ShieldCheck', 'violet', true, NULL, CURRENT_TIMESTAMP),
  ('0b000000-0000-4000-8000-000000000006', NULL, '0a000000-0000-4000-8000-000000000001', 'webhook-endpoint', 'Webhook endpoint', 'Webhook', 'amber', true, NULL, CURRENT_TIMESTAMP),
  ('0b000000-0000-4000-8000-000000000007', NULL, '0a000000-0000-4000-8000-000000000001', 'ledger-db', 'Ledger / DB', 'Database', 'slate', true, NULL, CURRENT_TIMESTAMP);

-- Сид: поля пресетов сегмента Payments.
INSERT INTO "diagrams"."BlockPresetField" ("id", "presetId", "key", "label", "icon", "type", "options", "isRequired", "order", "updatedAt")
VALUES
  -- Client
  (gen_random_uuid(), '0b000000-0000-4000-8000-000000000001', 'channel', 'Channel', NULL, 'SELECT', '["Web","Mobile app","POS"]'::jsonb, true, 0, CURRENT_TIMESTAMP),
  (gen_random_uuid(), '0b000000-0000-4000-8000-000000000001', 'region', 'Region', NULL, 'TEXT', NULL, false, 1, CURRENT_TIMESTAMP),
  -- Merchant backend
  (gen_random_uuid(), '0b000000-0000-4000-8000-000000000002', 'environment', 'Environment', NULL, 'SELECT', '["Production","Sandbox"]'::jsonb, true, 0, CURRENT_TIMESTAMP),
  (gen_random_uuid(), '0b000000-0000-4000-8000-000000000002', 'owner-team', 'Owner team', NULL, 'TEXT', NULL, false, 1, CURRENT_TIMESTAMP),
  -- Payment gateway
  (gen_random_uuid(), '0b000000-0000-4000-8000-000000000003', 'provider', 'Provider', NULL, 'TEXT', NULL, true, 0, CURRENT_TIMESTAMP),
  (gen_random_uuid(), '0b000000-0000-4000-8000-000000000003', 'api-version', 'API version', NULL, 'TEXT', NULL, false, 1, CURRENT_TIMESTAMP),
  (gen_random_uuid(), '0b000000-0000-4000-8000-000000000003', 'docs', 'Docs', NULL, 'LINK', NULL, false, 2, CURRENT_TIMESTAMP),
  -- Bank / PSP
  (gen_random_uuid(), '0b000000-0000-4000-8000-000000000004', 'provider', 'Provider', NULL, 'TEXT', NULL, true, 0, CURRENT_TIMESTAMP),
  (gen_random_uuid(), '0b000000-0000-4000-8000-000000000004', 'card-scheme', 'Card scheme', NULL, 'SELECT', '["Visa","Mastercard","Mir","Amex","Other"]'::jsonb, false, 1, CURRENT_TIMESTAMP),
  -- 3DS / ACS
  (gen_random_uuid(), '0b000000-0000-4000-8000-000000000005', '3ds-version', '3DS version', NULL, 'SELECT', '["3DS1","3DS2"]'::jsonb, false, 0, CURRENT_TIMESTAMP),
  (gen_random_uuid(), '0b000000-0000-4000-8000-000000000005', 'required', 'Required', NULL, 'BOOLEAN', NULL, false, 1, CURRENT_TIMESTAMP),
  -- Webhook endpoint
  (gen_random_uuid(), '0b000000-0000-4000-8000-000000000006', 'url', 'URL', NULL, 'LINK', NULL, true, 0, CURRENT_TIMESTAMP),
  (gen_random_uuid(), '0b000000-0000-4000-8000-000000000006', 'events', 'Events', NULL, 'TEXT', NULL, false, 1, CURRENT_TIMESTAMP),
  (gen_random_uuid(), '0b000000-0000-4000-8000-000000000006', 'signed', 'Signed', NULL, 'BOOLEAN', NULL, false, 2, CURRENT_TIMESTAMP),
  -- Ledger / DB
  (gen_random_uuid(), '0b000000-0000-4000-8000-000000000007', 'engine', 'Engine', NULL, 'TEXT', NULL, false, 0, CURRENT_TIMESTAMP),
  (gen_random_uuid(), '0b000000-0000-4000-8000-000000000007', 'pci-scope', 'PCI scope', NULL, 'BOOLEAN', NULL, false, 1, CURRENT_TIMESTAMP);
