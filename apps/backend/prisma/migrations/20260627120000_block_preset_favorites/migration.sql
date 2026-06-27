-- CreateTable
CREATE TABLE "diagrams"."BlockPresetFavorite" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "presetId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BlockPresetFavorite_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "BlockPresetFavorite_userId_idx" ON "diagrams"."BlockPresetFavorite"("userId");

-- CreateIndex
CREATE INDEX "BlockPresetFavorite_presetId_idx" ON "diagrams"."BlockPresetFavorite"("presetId");

-- CreateIndex
CREATE UNIQUE INDEX "BlockPresetFavorite_userId_presetId_key" ON "diagrams"."BlockPresetFavorite"("userId", "presetId");

-- AddForeignKey
ALTER TABLE "diagrams"."BlockPresetFavorite" ADD CONSTRAINT "BlockPresetFavorite_userId_fkey" FOREIGN KEY ("userId") REFERENCES "core"."User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "diagrams"."BlockPresetFavorite" ADD CONSTRAINT "BlockPresetFavorite_presetId_fkey" FOREIGN KEY ("presetId") REFERENCES "diagrams"."BlockPreset"("id") ON DELETE CASCADE ON UPDATE CASCADE;
